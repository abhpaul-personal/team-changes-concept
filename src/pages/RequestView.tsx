import type { StoredRequest } from '../git/repo';

export function RequestView({ item }: { item: StoredRequest }) {
  const { request, path, source } = item;

  return (
    <section className="request" aria-labelledby="request-name">
      <h2 id="request-name">{request.name}</h2>
      <p className="urlline">
        <span className={`method ${request.method.toLowerCase()}`}>{request.method}</span>
        <code>{request.url}</code>
      </p>

      <h3>Headers</h3>
      {request.headers.length > 0 ? (
        <table>
          <tbody>
            {request.headers.map((header) => (
              <tr key={header.name}>
                <th scope="row">{header.name}</th>
                <td>{header.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="empty">No headers.</p>
      )}

      <h3>Body</h3>
      {request.body ? <pre>{request.body}</pre> : <p className="empty">No body.</p>}

      <h3>Check</h3>
      {request.assertion ? (
        <p>
          <code>
            {request.assertion.target} {request.assertion.operator} {request.assertion.value}
          </code>
        </p>
      ) : (
        <p className="empty">No check.</p>
      )}

      <details>
        <summary>Plain text file: {path}</summary>
        <pre>{source}</pre>
      </details>
    </section>
  );
}
