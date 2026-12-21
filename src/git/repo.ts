/**
 * The collection lives in a real Git repository. In the browser `fs` is lightning-fs
 * (IndexedDB); in tests it is Node's fs. Nothing here talks to a network.
 */
import git, { type PromiseFsClient } from 'isomorphic-git';
import { diffRequest } from '../format/diff';
import { mergeRequest, type Side } from '../format/merge';
import { type ApiRequest, type Method, parseRequest, serializeRequest } from '../format/reqfile';
import { SEED_REQUESTS } from './seed';

export interface Repo {
  fs: PromiseFsClient;
  dir: string;
}

export interface StoredRequest {
  id: string;
  path: string;
  source: string;
  request: ApiRequest;
}

export const TEAM_BRANCH = 'main';
const COLLECTION = 'collection';
const SEED_AUTHOR = {
  name: 'Sam (teammate)',
  email: 'sam@petstore.example',
  // Fixed, so a reset always produces the same commit.
  timestamp: 1765756800,
  timezoneOffset: 0,
};

async function isSeeded({ fs, dir }: Repo): Promise<boolean> {
  try {
    await git.resolveRef({ fs, dir, ref: TEAM_BRANCH });
    return true;
  } catch {
    return false;
  }
}

async function removeTree(fs: PromiseFsClient, path: string): Promise<void> {
  let stat;
  try {
    stat = await fs.promises.lstat(path);
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') return;
    throw error;
  }
  if (!stat.isDirectory()) {
    await fs.promises.unlink(path);
    return;
  }
  for (const entry of await fs.promises.readdir(path)) await removeTree(fs, `${path}/${entry}`);
  await fs.promises.rmdir(path);
}

async function seed(repo: Repo): Promise<void> {
  const { fs, dir } = repo;
  // Clears a half-written repository left by a closed tab.
  await removeTree(fs, dir);
  await fs.promises.mkdir(dir);
  await git.init({ fs, dir, defaultBranch: TEAM_BRANCH });
  await fs.promises.mkdir(`${dir}/${COLLECTION}`);
  for (const [id, request] of Object.entries(SEED_REQUESTS)) {
    const filepath = `${COLLECTION}/${id}.req`;
    await fs.promises.writeFile(`${dir}/${filepath}`, serializeRequest(request), 'utf8');
    await git.add({ fs, dir, filepath });
  }
  await git.commit({ fs, dir, message: 'Add the Pet Store collection', author: SEED_AUTHOR });
}

export async function openRepo(repo: Repo): Promise<void> {
  if (!(await isSeeded(repo))) await seed(repo);
}

export async function resetRepo(repo: Repo): Promise<void> {
  await seed(repo);
}

export async function listRequests({ fs, dir }: Repo): Promise<StoredRequest[]> {
  const files: string[] = await fs.promises.readdir(`${dir}/${COLLECTION}`);
  const stored = await Promise.all(
    files
      .filter((file) => file.endsWith('.req'))
      .map(async (file) => {
        const path = `${COLLECTION}/${file}`;
        const source = String(await fs.promises.readFile(`${dir}/${path}`, 'utf8'));
        return { id: file.replace(/\.req$/, ''), path, source, request: parseRequest(source) };
      }),
  );
  return stored.sort((a, b) => a.request.order - b.request.order);
}

export async function currentBranch({ fs, dir }: Repo): Promise<string> {
  return (await git.currentBranch({ fs, dir })) ?? TEAM_BRANCH;
}

const YOU = { name: 'You', email: 'you@petstore.example' };

export interface Version {
  oid: string;
  message: string;
  author: string;
}

export function changeName(description: string, taken: string[]): string {
  const words = description
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^change-/, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  const base = `change-${words || 'untitled'}`;
  let name = base;
  for (let n = 2; taken.includes(name); n += 1) name = `${base}-${n}`;
  return name;
}

export async function listChanges({ fs, dir }: Repo): Promise<string[]> {
  const branches = await git.listBranches({ fs, dir });
  return branches.filter((branch) => branch !== TEAM_BRANCH).sort();
}

/** Unsaved edits live outside the working tree, so switching can safely overwrite it. */
export async function switchTo({ fs, dir }: Repo, ref: string): Promise<void> {
  await git.checkout({ fs, dir, ref, force: true });
}

/** A new change always starts from the team's copy. */
export async function startChange(repo: Repo, description: string): Promise<string> {
  const name = changeName(description, await listChanges(repo));
  await git.branch({ fs: repo.fs, dir: repo.dir, ref: name, object: TEAM_BRANCH });
  await switchTo(repo, name);
  return name;
}

export async function saveVersion(
  repo: Repo,
  edits: { path: string; request: ApiRequest }[],
  message: string,
): Promise<string> {
  const { fs, dir } = repo;
  if ((await currentBranch(repo)) === TEAM_BRANCH) throw new Error('Start a change before saving a version.');
  // Serialize everything first, so one bad request stops the save before any file is written.
  const files = edits.map(({ path, request }) => ({ path, source: serializeRequest(request) }));
  for (const { path, source } of files) {
    await fs.promises.writeFile(`${dir}/${path}`, source, 'utf8');
    await git.add({ fs, dir, filepath: path });
  }
  return git.commit({ fs, dir, message: message.trim(), author: YOU });
}

/** Commits on `branch` that the team's copy does not have, newest first. */
export async function savedVersions({ fs, dir }: Repo, branch: string): Promise<Version[]> {
  const team = new Set((await git.log({ fs, dir, ref: TEAM_BRANCH })).map((entry) => entry.oid));
  return (await git.log({ fs, dir, ref: branch }))
    .filter((entry) => !team.has(entry.oid))
    .map(toVersion);
}

export async function history({ fs, dir }: Repo, ref: string): Promise<Version[]> {
  return (await git.log({ fs, dir, ref })).map(toVersion);
}

function toVersion({ oid, commit }: { oid: string; commit: { message: string; author: { name: string } } }): Version {
  return { oid, message: commit.message.trim(), author: commit.author.name };
}

export interface ComparedRequest {
  id: string;
  path: string;
  before: ApiRequest;
  after: ApiRequest;
}

export async function headOf({ fs, dir }: Repo, ref: string): Promise<string> {
  return git.resolveRef({ fs, dir, ref });
}

async function commonStart({ fs, dir }: Repo, a: string, b: string): Promise<string> {
  const [base] = await git.findMergeBase({ fs, dir, oids: [a, b] });
  return base;
}

async function readAt({ fs, dir }: Repo, oid: string, path: string): Promise<string> {
  const { blob } = await git.readBlob({ fs, dir, oid, filepath: path });
  return new TextDecoder().decode(blob);
}

async function pathsAt({ fs, dir }: Repo, oid: string): Promise<string[]> {
  const files = await git.listFiles({ fs, dir, ref: oid });
  return files.filter((file) => file.startsWith(`${COLLECTION}/`) && file.endsWith('.req'));
}

const idOf = (path: string) => path.slice(COLLECTION.length + 1, -'.req'.length);

/** What a change would add to the team's copy, measured from where the two last agreed. */
export async function compareWithTeam(repo: Repo, branch: string): Promise<ComparedRequest[]> {
  const ours = await headOf(repo, branch);
  const base = await commonStart(repo, ours, await headOf(repo, TEAM_BRANCH));
  const compared: ComparedRequest[] = [];
  for (const path of await pathsAt(repo, ours)) {
    const [before, after] = await Promise.all([readAt(repo, base, path), readAt(repo, ours, path)]);
    if (before !== after) {
      compared.push({ id: idOf(path), path, before: parseRequest(before), after: parseRequest(after) });
    }
  }
  return compared;
}

export async function teamHasUpdates(repo: Repo, branch: string): Promise<boolean> {
  const team = await headOf(repo, TEAM_BRANCH);
  return (await commonStart(repo, await headOf(repo, branch), team)) !== team;
}

export interface MergePlan {
  branch: string;
  ours: string;
  theirs: string;
  files: { id: string; path: string; base: ApiRequest; yours: ApiRequest; theirs: ApiRequest }[];
}

export async function planMerge(repo: Repo, branch: string): Promise<MergePlan> {
  const ours = await headOf(repo, branch);
  const theirs = await headOf(repo, TEAM_BRANCH);
  const base = await commonStart(repo, ours, theirs);
  const files: MergePlan['files'] = [];
  for (const path of await pathsAt(repo, theirs)) {
    const [b, y, t] = await Promise.all([base, ours, theirs].map((oid) => readAt(repo, oid, path)));
    if (b !== t) {
      files.push({ id: idOf(path), path, base: parseRequest(b), yours: parseRequest(y), theirs: parseRequest(t) });
    }
  }
  return { branch, ours, theirs, files };
}

/** `choices` is keyed by request id, then field key. Every conflict needs an answer. */
export async function applyMerge(
  repo: Repo,
  plan: MergePlan,
  choices: Record<string, Record<string, Side>>,
): Promise<void> {
  const { fs, dir } = repo;
  if ((await currentBranch(repo)) !== plan.branch || (await headOf(repo, plan.branch)) !== plan.ours) {
    throw new Error('Your change moved on while you were choosing. Get the teammate changes again.');
  }
  const files = plan.files.map((file) => {
    const answers = choices[file.id] ?? {};
    const { merged, conflicts } = mergeRequest(file.base, file.yours, file.theirs, answers);
    if (conflicts.some((conflict) => !answers[conflict.key])) throw new Error('Choose a value for every field first.');
    return { path: file.path, source: serializeRequest(merged) };
  });
  for (const { path, source } of files) {
    await fs.promises.writeFile(`${dir}/${path}`, source, 'utf8');
    await git.add({ fs, dir, filepath: path });
  }
  await git.commit({ fs, dir, message: 'Combine with Sam’s changes', author: YOU, parent: [plan.ours, plan.theirs] });
}

const OTHER_METHOD: Record<Method, Method> = { GET: 'POST', POST: 'PUT', PUT: 'PATCH', PATCH: 'PUT', DELETE: 'POST' };

function withHeader(request: ApiRequest, name: string, value: string): ApiRequest {
  const lower = name.toLowerCase();
  const headers = request.headers.filter((header) => header.name.toLowerCase() !== lower);
  return { ...request, headers: [...headers, { name, value }] };
}

/** A different value for the same field, so the two sides disagree. */
function samsVersionOf(team: ApiRequest, field: string, yours: ApiRequest): ApiRequest {
  if (field === 'URL') return { ...team, url: `${team.url}${team.url.includes('?') ? '&' : '?'}region=eu` };
  if (field === 'method') {
    const method = OTHER_METHOD[yours.method];
    return { ...team, method: method === team.method ? OTHER_METHOD[method] : method };
  }
  if (field === 'body') return { ...team, body: `${team.body}\n{ "note": "updated by Sam" }`.trim() };
  if (field === 'check') {
    const target = yours.assertion?.target ?? team.assertion?.target ?? 'status';
    const value = yours.assertion?.value === '202' ? '203' : '202';
    return { ...team, assertion: { target, operator: 'equals', value } };
  }
  const name = field.replace(/^header /, '');
  const value = yours.headers.find((header) => header.name === name)?.value;
  return withHeader(team, name, value === 'sam-value' ? 'sam-other-value' : 'sam-value');
}

/**
 * Demo only. "Sam" commits to the team's copy: up to two fields you also changed,
 * plus one header you did not touch.
 */
export async function simulateTeammate(repo: Repo): Promise<string> {
  const { fs, dir } = repo;
  const branch = await currentBranch(repo);
  if (branch === TEAM_BRANCH) throw new Error('Start a change first.');
  const [target] = await compareWithTeam(repo, branch);
  if (!target) throw new Error('Save a version first, so Sam has something to collide with.');

  await switchTo(repo, TEAM_BRANCH);
  try {
    const team = parseRequest(String(await fs.promises.readFile(`${dir}/${target.path}`, 'utf8')));
    let theirs = team;
    for (const change of diffRequest(target.before, target.after).slice(0, 2)) {
      theirs = samsVersionOf(theirs, change.field, target.after);
    }
    let n = 1;
    const used = [...target.after.headers, ...team.headers].map((header) => header.name.toLowerCase());
    while (used.includes(`x-request-source${n > 1 ? `-${n}` : ''}`)) n += 1;
    theirs = withHeader(theirs, `X-Request-Source${n > 1 ? `-${n}` : ''}`, 'web');

    await fs.promises.writeFile(`${dir}/${target.path}`, serializeRequest(theirs), 'utf8');
    await git.add({ fs, dir, filepath: target.path });
    await git.commit({
      fs,
      dir,
      message: `Update ${team.name}`,
      author: { name: SEED_AUTHOR.name, email: SEED_AUTHOR.email },
    });
    return team.name;
  } finally {
    await switchTo(repo, branch);
  }
}
