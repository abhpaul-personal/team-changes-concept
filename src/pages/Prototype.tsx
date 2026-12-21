import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { diffRequest, suggestMessage } from '../format/diff';
import { mergeRequest, type Side } from '../format/merge';
import { suggestReview } from '../format/summary';
import type { ApiRequest } from '../format/reqfile';
import { browserRepo } from '../git/browser';
import {
  applyMerge,
  type ComparedRequest,
  compareWithTeam,
  headOf,
  type MergePlan,
  planMerge,
  simulateTeammate,
  teamHasUpdates,
  currentBranch,
  history,
  listChanges,
  listRequests,
  openRepo,
  resetRepo,
  savedVersions,
  saveVersion,
  startChange,
  type StoredRequest,
  switchTo,
  TEAM_BRANCH,
  type Version,
} from '../git/repo';
import { BASE_URL } from '../git/seed';
import { RequestEditor } from './RequestEditor';
import { RequestView } from './RequestView';
import { Resolve } from './Resolve';
import { type Draft, ShareDraft } from './ShareDraft';
import { type GitLog, ShowGit } from './ShowGit';
import { StartChange } from './StartChange';
import { emptyWork, isEdited, loadWork, problemWith, storeWork, type Work } from './store';

interface Snapshot {
  requests: StoredRequest[];
  branch: string;
  changes: string[];
  versions: Version[];
  logs: GitLog[];
  head: string;
  compared: ComparedRequest[];
  teamNewer: boolean;
}

// One shared promise, so two mounts never seed the same repository at once.
let opening: Promise<void> | null = null;

async function load(): Promise<Snapshot> {
  opening ??= openRepo(browserRepo).catch((error) => {
    opening = null;
    throw error;
  });
  await opening;
  const branch = await currentBranch(browserRepo);
  const changes = await listChanges(browserRepo);
  const logs = await Promise.all(
    [TEAM_BRANCH, ...changes].map(async (name) => ({ branch: name, versions: await history(browserRepo, name) })),
  );
  const onChange = branch !== TEAM_BRANCH;
  return {
    head: await headOf(browserRepo, branch),
    compared: onChange ? await compareWithTeam(browserRepo, branch) : [],
    teamNewer: onChange && (await teamHasUpdates(browserRepo, branch)),
    branch,
    changes,
    logs,
    requests: await listRequests(browserRepo),
    versions: branch === TEAM_BRANCH ? [] : await savedVersions(browserRepo, branch),
  };
}

const quote = (text: string) => `"${text.replace(/["\\$`]/g, '\\$&')}"`;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

export function Prototype() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [work, setWork] = useState<Work>(loadWork);
  const [selected, setSelected] = useState('log-in');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  const [showGit, setShowGit] = useState(false);
  /** null means "use the suggestion". */
  const [message, setMessage] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [plan, setPlan] = useState<MergePlan | null>(null);
  const [confirmation, setConfirmation] = useState<string[]>([]);

  const closePanels = () => {
    setSharing(false);
    setPlan(null);
    setConfirmation([]);
  };

  const fail = (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason));
  const refresh = useCallback(async () => setSnapshot(await load()), []);

  useEffect(() => {
    refresh().catch(fail);
  }, [refresh]);
  useEffect(() => storeWork(work), [work]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await action();
      await refresh();
    } catch (reason) {
      fail(reason);
    } finally {
      setBusy(false);
    }
  }

  const branch = snapshot?.branch ?? TEAM_BRANCH;
  const onChange = branch !== TEAM_BRANCH;
  const drafts = work.drafts[branch] ?? {};
  const edited = (snapshot?.requests ?? []).flatMap((item) => {
    const draft = drafts[item.id];
    return onChange && draft && isEdited(draft, item.source) ? [{ item, draft }] : [];
  });
  const problem = edited
    .map(({ draft }) => ({ name: draft.name, text: problemWith(draft) }))
    .find((found) => found.text);
  const suggestion = suggestMessage(
    edited.map(({ item, draft }) => ({ name: draft.name, changes: diffRequest(item.request, draft) })),
  );
  const current = snapshot?.requests.find((item) => item.id === selected);

  function setDraft(id: string, draft: ApiRequest | null) {
    setNotice('');
    setWork((previous) => {
      const next = { ...previous.drafts[branch] };
      if (draft) next[id] = draft;
      else delete next[id];
      return { ...previous, drafts: { ...previous.drafts, [branch]: next } };
    });
  }

  const start = (description: string) =>
    run(async () => {
      const name = await startChange(browserRepo, description);
      closePanels();
      setWork((w) => ({ ...w, commands: [...w.commands, `git switch -c ${name} ${TEAM_BRANCH}`] }));
      setStarting(false);
      setMessage(null);
    });

  const change = (name: string) =>
    run(async () => {
      await switchTo(browserRepo, name);
      closePanels();
      setWork((w) => ({ ...w, commands: [...w.commands, `git switch ${name}`] }));
      setMessage(null);
    });

  function save(event: FormEvent) {
    event.preventDefault();
    const text = (message ?? suggestion).trim();
    if (!text || problem || edited.length === 0) return;
    void run(async () => {
      await saveVersion(
        browserRepo,
        edited.map(({ item, draft }) => ({ path: item.path, request: draft })),
        text,
      );
      const paths = edited.map(({ item }) => item.path).join(' ');
      setWork((w) => ({
        ...w,
        drafts: { ...w.drafts, [branch]: {} },
        commands: [...w.commands, `git add ${paths}`, `git commit -m ${quote(text)}`],
      }));
      setMessage(null);
      setConfirmation([]);
      setNotice('Version saved.');
    });
  }

  const shared = work.shared[branch];
  const versionCount = snapshot?.versions.length ?? 0;
  const shareBlocker =
    versionCount === 0
      ? 'Save a version first.'
      : edited.length > 0
        ? 'Save your unsaved edits first.'
        : snapshot?.teamNewer
          ? 'Get Sam’s changes first.'
          : snapshot?.compared.length === 0
            ? 'Your change now matches the team’s copy, so there is nothing to review.'
            : '';

  const suggestedDraft = (): Draft => ({
    ...suggestReview(
      (snapshot?.compared ?? []).map(({ before, after }) => ({ name: after.name, changes: diffRequest(before, after) })),
    ),
    provider: shared?.provider ?? 'GitHub',
  });

  const share = (draft: Draft) =>
    run(async () => {
      const oid = snapshot!.head;
      setWork((w) => ({
        ...w,
        shared: { ...w.shared, [branch]: { ...draft, oid } },
        commands: [
          ...w.commands,
          `git push -u origin ${branch}   # simulated`,
          `# open a ${draft.provider === 'GitLab' ? 'merge' : 'pull'} request on ${draft.provider}: ${branch} into ${TEAM_BRANCH}`,
        ],
      }));
      setSharing(false);
      setNotice('Shared for review (simulated). Nothing left your browser.');
    });

  const teammate = () =>
    run(async () => {
      const name = await simulateTeammate(browserRepo);
      setWork((w) => ({ ...w, commands: [...w.commands, `# Sam (simulated) commits a change to ${name} on ${TEAM_BRANCH}`] }));
      setSharing(false);
      setConfirmation([]);
      setNotice(`Sam changed “${name}”.`);
    });

  async function finishMerge(merge: MergePlan, choices: Record<string, Record<string, Side>>) {
    await applyMerge(browserRepo, merge, choices);
    const lines = merge.files.map((file) => {
      const { conflicts, fromTheirs } = mergeRequest(file.base, file.yours, file.theirs);
      const pick = (side: Side) => conflicts.filter((c) => choices[file.id]?.[c.key] === side).map((c) => c.label);
      const parts = [
        pick('yours').length ? `kept your ${pick('yours').join(', ')}` : '',
        pick('theirs').length ? `used Sam’s ${pick('theirs').join(', ')}` : '',
        fromTheirs.length ? `brought in Sam’s ${fromTheirs.join(', ')}` : '',
      ].filter(Boolean);
      return `${file.yours.name}: ${parts.join('; ')}.`;
    });
    const paths = merge.files.map((file) => file.path).join(' ');
    setWork((w) => ({
      ...w,
      commands: [
        ...w.commands,
        `git merge ${TEAM_BRANCH}`,
        `git add ${paths}`,
        'git commit -m "Combine with Sam’s changes"',
      ],
    }));
    setPlan(null);
    setConfirmation(lines);
  }

  const getTeamChanges = () =>
    run(async () => {
      const next = await planMerge(browserRepo, branch);
      const hasQuestions = next.files.some((f) => mergeRequest(f.base, f.yours, f.theirs).conflicts.length > 0);
      setSharing(false);
      setConfirmation([]);
      if (hasQuestions) setPlan(next);
      else await finishMerge(next, {});
    });

  function reset() {
    const hasWork =
      (snapshot?.changes.length ?? 0) > 0 || Object.values(work.drafts).some((d) => Object.keys(d).length > 0);
    if (hasWork && !window.confirm('Reset sample data? Your changes, saved versions and unsaved edits will be deleted.')) {
      return;
    }
    void run(async () => {
      await resetRepo(browserRepo);
      setWork(emptyWork());
      closePanels();
      setSelected('log-in');
      setStarting(false);
      setMessage(null);
      setNotice('Sample data restored.');
    });
  }

  let status = 'Opening the collection…';
  if (snapshot) {
    status = onChange
      ? `${plural(snapshot.versions.length, 'saved version')}. ` +
        (!shared
          ? 'Not shared yet.'
          : shared.oid === snapshot.head
            ? 'Shared for review (simulated).'
            : 'Shared for review, with newer work not shared yet.') +
        (snapshot.teamNewer ? ' Sam has newer changes.' : '') +
        (edited.length > 0 ? ` Unsaved edits in ${plural(edited.length, 'request')}.` : '')
      : 'Start a change to edit a request.';
  }

  return (
    <div className="prototype">
      <h1 className="visually-hidden">Prototype</h1>
      <div className="statusbar">
        <p role="status">
          {snapshot && (
            <>
              You are working on: <strong>{onChange ? branch : 'the team’s copy'}</strong>.{' '}
            </>
          )}
          {status}
        </p>
        <span className="notice" aria-live="polite">
          {notice}
        </span>
        {snapshot && snapshot.changes.length > 0 && (
          <label className="switcher">
            Work on
            <select value={branch} disabled={busy} onChange={(e) => change(e.target.value)}>
              <option value={TEAM_BRANCH}>The team’s copy</option>
              {snapshot.changes.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
        )}
        <button id="start-change" type="button" className="primary" disabled={!snapshot || busy} onClick={() => setStarting(true)}>
          Start a change
        </button>
        <label className="toggle">
          <input type="checkbox" checked={showGit} onChange={(e) => setShowGit(e.target.checked)} />
          Show Git
        </label>
        <button type="button" onClick={reset} disabled={busy}>
          Reset sample data
        </button>
      </div>

      {starting && <StartChange busy={busy} onStart={start} onCancel={() => {
        setStarting(false);
        requestAnimationFrame(() => document.getElementById('start-change')?.focus());
      }} />}

      {onChange && (
        <form className="panel" onSubmit={save}>
          <label htmlFor="version-message">Describe this version</label>
          <input
            id="version-message"
            value={message ?? (edited.length > 0 ? suggestion : '')}
            disabled={edited.length === 0}
            onChange={(e) => setMessage(e.target.value)}
          />
          <button
            type="submit"
            className="primary"
            disabled={busy || edited.length === 0 || !!problem || (message !== null && !message.trim())}
          >
            Save a version
          </button>
          <span className={problem ? 'hint problem' : 'hint'}>
            {problem
              ? `${problem.name}: ${problem.text}`
              : edited.length === 0
                ? 'Edit a request first. There is nothing new to save.'
                : 'The description is a suggestion. Change it if you like.'}
          </span>
        </form>
      )}

      {onChange && snapshot && (
        <div className="panel">
          <button type="button" className="primary" disabled={busy || !!shareBlocker} onClick={() => {
            setPlan(null);
            setConfirmation([]);
            setSharing(true);
          }}>
            Share for review
          </button>
          {snapshot.teamNewer ? (
            <button type="button" disabled={busy || edited.length > 0} onClick={getTeamChanges}>
              Get Sam’s changes
            </button>
          ) : (
            <button type="button" className="demo" disabled={busy || versionCount === 0 || edited.length > 0 || snapshot.compared.length === 0} onClick={teammate}>
              Demo: a teammate edits this too
            </button>
          )}
          <span className="hint">{shareBlocker}</span>
        </div>
      )}

      {confirmation.length > 0 && (
        <div className="confirmation" role="status">
          <strong>Done. Your change and Sam’s are combined.</strong>
          {confirmation.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}

      {error && (
        <p className="error" role="alert">
          Something went wrong. {error} If it keeps happening, use “Reset sample data”.
        </p>
      )}

      {showGit && snapshot && <ShowGit current={branch} logs={snapshot.logs} commands={work.commands} />}

      {sharing && snapshot && (
        <ShareDraft
          initial={shared && shared.oid === snapshot.head ? shared : suggestedDraft()}
          compared={snapshot.compared}
          busy={busy}
          onShare={share}
          onBack={() => setSharing(false)}
        />
      )}
      {plan && (
        <Resolve
          plan={plan}
          busy={busy}
          onFinish={(choices) => run(() => finishMerge(plan, choices))}
          onCancel={() => setPlan(null)}
        />
      )}

      <div className="workspace" hidden={sharing || !!plan}>
        <nav className="sidebar" aria-label="Requests">
          <h2>Pet Store API</h2>
          <ul>
            {snapshot?.requests.map((item) => {
              const isUnsaved = edited.some((entry) => entry.item.id === item.id);
              const method = (onChange && drafts[item.id]?.method) || item.request.method;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={item.id === selected ? 'true' : undefined}
                    onClick={() => setSelected(item.id)}
                  >
                    <span className={`method ${method.toLowerCase()}`}>{method}</span>
                    {item.request.name}
                    {isUnsaved && <span className="unsaved">unsaved</span>}
                  </button>
                </li>
              );
            })}
          </ul>
          <dl className="env">
            <dt>baseUrl</dt>
            <dd>{BASE_URL}</dd>
          </dl>
        </nav>
        {current &&
          (onChange ? (
            <RequestEditor
              key={`${branch}/${current.id}`}
              draft={drafts[current.id] ?? current.request}
              path={current.path}
              onChange={(draft) => setDraft(current.id, draft)}
              onUndo={edited.some((e) => e.item.id === current.id) ? () => setDraft(current.id, null) : undefined}
            />
          ) : (
            <RequestView key={current.id} item={current} />
          ))}
      </div>
    </div>
  );
}
