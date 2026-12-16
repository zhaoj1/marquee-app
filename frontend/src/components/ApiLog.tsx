import { useState, useSyncExternalStore } from 'react';
import { apiLog } from '../api';

export function ApiLog() {
  const entries = useSyncExternalStore(apiLog.subscribe, apiLog.get);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button id="apibtn" type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        API calls · <b>{entries.length}</b>
      </button>
      {open && (
        <section id="apipanel" aria-label="API call log">
          <h2>API calls</h2>
          <p>Each request the page sends to the backend, newest first.</p>
          {entries.map((c) => {
            const summary = Array.isArray(c.response)
              ? `${c.response.length} rows`
              : (c.response as { detail?: string } | null)?.detail ?? 'ok';
            const json = JSON.stringify(c.response, null, 1) ?? '';
            return (
              <details className="call" key={c.id}>
                <summary>
                  <span className={`m ${c.method}`}>{c.method}</span>
                  <span className="p">/api{c.path}</span>
                  <span className={c.status >= 400 || c.status === 0 ? 's bad' : 's'}>{c.status} · {summary} · {c.ms}ms</span>
                </summary>
                {c.body !== undefined && <pre>body {JSON.stringify(c.body)}</pre>}
                <pre>{json.length > 1500 ? `${json.slice(0, 1500)}\n…` : json}</pre>
              </details>
            );
          })}
        </section>
      )}
    </>
  );
}
