import * as fs from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import git from 'isomorphic-git';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  applyMerge,
  changeName,
  compareWithTeam,
  planMerge,
  simulateTeammate,
  teamHasUpdates,
  currentBranch,
  listChanges,
  listRequests,
  openRepo,
  type Repo,
  resetRepo,
  savedVersions,
  saveVersion,
  startChange,
  switchTo,
  TEAM_BRANCH,
} from './repo';
import { SEED_REQUESTS } from './seed';
import { mergeRequest } from '../format/merge';

let root: string;
let repo: Repo;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'petstore-'));
  repo = { fs, dir: join(root, 'repo') };
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('the collection repository', () => {
  it('seeds six requests in one real commit on the team branch', async () => {
    await openRepo(repo);
    const stored = await listRequests(repo);
    expect(stored.map((item) => item.request)).toEqual(Object.values(SEED_REQUESTS));
    expect(await currentBranch(repo)).toBe(TEAM_BRANCH);
    expect(await git.log({ ...repo })).toHaveLength(1);
  });

  it('leaves existing work alone when opened again', async () => {
    await openRepo(repo);
    const file = join(repo.dir, 'collection/log-in.req');
    const edited = fs.readFileSync(file, 'utf8').replace('order: 1', 'order: 9');
    await writeFile(file, edited);
    await openRepo(repo);
    expect(fs.readFileSync(file, 'utf8')).toBe(edited);
  });

  it('reset restores the same commit', async () => {
    await openRepo(repo);
    const [before] = await git.log({ ...repo });
    await writeFile(join(repo.dir, 'collection/log-in.req'), 'broken');
    await resetRepo(repo);
    const [after] = await git.log({ ...repo });
    expect(after.oid).toBe(before.oid);
    expect(await listRequests(repo)).toHaveLength(6);
  });
});

describe('a change', () => {
  const edit = (url: string) => [{ path: 'collection/log-in.req', request: { ...SEED_REQUESTS['log-in'], url } }];
  const loginUrl = async () => (await listRequests(repo))[0].request.url;

  it('gets a friendly, unused name', () => {
    expect(changeName('Login test!', [])).toBe('change-login-test');
    expect(changeName('change login test', ['change-login-test'])).toBe('change-login-test-2');
    expect(changeName('???', [])).toBe('change-untitled');
  });

  it('keeps saved versions apart from the team copy', async () => {
    await openRepo(repo);
    const name = await startChange(repo, 'login test');
    await saveVersion(repo, edit('/one'), 'First');
    await saveVersion(repo, edit('/two'), 'Second');
    expect((await savedVersions(repo, name)).map((version) => version.message)).toEqual(['Second', 'First']);

    await switchTo(repo, TEAM_BRANCH);
    expect(await loginUrl()).toBe(SEED_REQUESTS['log-in'].url);
    await switchTo(repo, name);
    expect(await loginUrl()).toBe('/two');
    expect(await currentBranch(repo)).toBe(name);
  });

  it('cannot be saved onto the team copy', async () => {
    await openRepo(repo);
    await expect(saveVersion(repo, edit('/one'), 'No')).rejects.toThrow(/Start a change/);
  });

  it('is removed by a reset', async () => {
    await openRepo(repo);
    await startChange(repo, 'login test');
    await resetRepo(repo);
    expect(await listChanges(repo)).toEqual([]);
  });
});

describe('a teammate changing the same request', () => {
  const mine = { ...SEED_REQUESTS['log-in'], url: '/mine' };

  async function collide() {
    await openRepo(repo);
    const name = await startChange(repo, 'login test');
    await saveVersion(repo, [{ path: 'collection/log-in.req', request: mine }], 'Mine');
    await simulateTeammate(repo);
    return name;
  }

  it('leaves you on your change and marks the team copy as newer', async () => {
    const name = await collide();
    expect(await currentBranch(repo)).toBe(name);
    expect(await teamHasUpdates(repo, name)).toBe(true);
    expect((await compareWithTeam(repo, name))[0].before.url).toBe(SEED_REQUESTS['log-in'].url);
  });

  it('refuses to merge until every conflict is answered', async () => {
    const plan = await planMerge(repo, await collide());
    await expect(applyMerge(repo, plan, {})).rejects.toThrow(/every field/);
  });

  it('makes a real merge commit with your choice and the other change', async () => {
    const name = await collide();
    const plan = await planMerge(repo, name);
    const [file] = plan.files;
    expect(mergeRequest(file.base, file.yours, file.theirs).conflicts.map((c) => c.key)).toEqual(['url']);
    await applyMerge(repo, plan, { 'log-in': { url: 'yours' } });

    const [head] = await git.log({ ...repo, ref: name });
    expect(head.commit.parent).toEqual([plan.ours, plan.theirs]);
    const login = (await listRequests(repo))[0].request;
    expect(login.url).toBe('/mine');
    expect(login.headers.map((h) => h.name)).toContain('X-Request-Source');
    expect(await teamHasUpdates(repo, name)).toBe(false);
    expect(await savedVersions(repo, name)).toHaveLength(2);
    expect((await compareWithTeam(repo, name))[0].after.url).toBe('/mine');
  });
});
