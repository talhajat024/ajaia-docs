'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/client';

type User = { id: string; name: string; email: string };
type Doc = { id: string; title: string; owner_name: string; updated_at: string };

export default function Home() {
  const router = useRouter();
  const [session, setSession] = useState<{ user: User | null; users: User[] }>();
  const [docs, setDocs] = useState<{ owned: Doc[]; shared: Doc[] }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api('/api/session');
      setSession(next);
      setDocs(next.user ? await api('/api/documents') : undefined);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function run(work: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  const open = (id: string) => router.push(`/docs/${id}`);

  if (!session) return <main>{error ? <p className="error" role="alert">{error}</p> : <p>Loading…</p>}</main>;

  if (!session.user)
    return (
      <main className="narrow">
        <h1>Ajaia Docs</h1>
        <p>Demo sign-in: pick a seeded user. No password needed.</p>
        {session.users.map((u) => (
          <button key={u.id} className="user" disabled={busy}
            onClick={() => run(async () => { await api('/api/session', 'POST', { userId: u.id }); await load(); })}>
            <strong>{u.name}</strong> <span>{u.email}</span>
          </button>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
      </main>
    );

  const section = (heading: string, list: Doc[] = [], empty: string, shared = false) => (
    <section>
      <h2>{heading}</h2>
      {list.length === 0 && <p className="muted">{empty}</p>}
      <ul className="docs">
        {list.map((d) => (
          <li key={d.id}>
            <Link href={`/docs/${d.id}`}>{d.title}</Link>
            <span className="muted">
              {shared && <span className="badge">Shared by {d.owner_name}</span>}
              {new Date(d.updated_at).toLocaleString()}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <main>
      <header>
        <h1>Ajaia Docs</h1>
        <span>
          Signed in as <strong>{session.user.name}</strong>{' '}
          <button onClick={() => run(async () => { await api('/api/session', 'DELETE'); setDocs(undefined); await load(); })}>
            Switch user
          </button>
        </span>
      </header>
      <div className="actions">
        <button className="primary" disabled={busy}
          onClick={() => run(async () => open((await api('/api/documents', 'POST')).id))}>
          New document
        </button>
        <label className="button">
          Upload file
          <input type="file" accept=".txt,.md" hidden disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const form = new FormData();
              form.append('file', file);
              run(async () => open((await api('/api/documents/import', 'POST', form)).id));
            }} />
        </label>
        <span className="muted">.txt or .md, up to 200 KB</span>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {!docs ? <p>Loading…</p> : (
        <>
          {section('Owned by me', docs.owned, 'No documents yet. Create one or upload a file.')}
          {section('Shared with me', docs.shared, 'Nothing has been shared with you.', true)}
        </>
      )}
    </main>
  );
}
