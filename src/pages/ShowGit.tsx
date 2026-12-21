import type { Version } from '../git/repo';

export interface GitLog {
  branch: string;
  versions: Version[];
}

export function ShowGit({ current, logs, commands }: { current: string; logs: GitLog[]; commands: string[] }) {
  return (
    <section id="git-panel" className="git-panel" aria-label="Git details">
      <div>
        <h2>Commands for what you did</h2>
        {commands.length > 0 ? (
          <pre tabIndex={0}>{commands.join('\n')}</pre>
        ) : (
          <p>Nothing yet. Start a change and the matching commands appear here.</p>
        )}
      </div>
      <div>
        <h2>Branches and commits in this browser</h2>
        <pre tabIndex={0}>
          {logs
            .map(
              ({ branch, versions }) =>
                `${branch === current ? '*' : ' '} ${branch}\n` +
                versions.map((v) => `    ${v.oid.slice(0, 7)} ${v.message} (${v.author})`).join('\n'),
            )
            .join('\n')}
        </pre>
      </div>
    </section>
  );
}
