'use client';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../../lib/client';

type User = { id: string; name: string; email: string };
type Doc = {
  id: string; title: string; content: object; version: number;
  ownerName: string; isOwner: boolean; sharedWith: User[];
};

export default function Page() {
  const { id } = useParams<{ id: string }>();
  const [doc, setDoc] = useState<Doc>();
  const [error, setError] = useState('');
  useEffect(() => {
    api<Doc>(`/api/documents/${id}`).then(setDoc).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <main><p className="error" role="alert">{error}</p><Link href="/">Back to documents</Link></main>;
  if (!doc) return <main><p>Loading…</p></main>;
  return <DocumentEditor doc={doc} />;
}

function DocumentEditor({ doc }: { doc: Doc }) {
  const router = useRouter();
  const url = `/api/documents/${doc.id}`;
  const [title, setTitle] = useState(doc.title);
  const [status, setStatus] = useState('Saved');
  const [error, setError] = useState('');
  const version = useRef(doc.version);
  const titleRef = useRef(doc.title);
  const changes = useRef(0); // edits made
  const saved = useRef(0); // edits stored on the server
  const inFlight = useRef<Promise<boolean> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editorRef = useRef<Editor | null>(null);

  // Saves run one at a time, so our own requests never conflict with each other.
  const save = useCallback(async (): Promise<boolean> => {
    clearTimeout(timer.current);
    while (inFlight.current) await inFlight.current;
    if (saved.current === changes.current || !editorRef.current) return true;
    const target = changes.current;
    setStatus('Saving…');
    inFlight.current = api(url, 'PATCH', {
      title: titleRef.current.trim() || 'Untitled',
      content: editorRef.current.getJSON(),
      version: version.current,
    }).then((result) => {
      version.current = result.version;
      saved.current = target;
      setError('');
      setStatus(changes.current === target ? 'Saved' : 'Unsaved changes');
      return true;
    }).catch((e) => {
      setError(e.message);
      setStatus('Not saved');
      return false;
    }).finally(() => { inFlight.current = null; });
    return inFlight.current;
  }, [url]);

  const changed = useCallback(() => {
    changes.current += 1;
    setStatus('Unsaved changes');
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 1000);
  }, [save]);

  const editor = useEditor({
    extensions: [StarterKit],
    content: doc.content,
    immediatelyRender: false,
    editorProps: { attributes: { 'aria-label': 'Document content' } },
    onUpdate: changed,
  });
  editorRef.current = editor;

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current !== changes.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      save(); // flush on in-app navigation
    };
  }, [save]);

  return (
    <main>
      <header>
        <a href="/" onClick={async (e) => {
          e.preventDefault();
          if ((await save()) || confirm('Your changes are not saved. Leave anyway?')) router.push('/');
        }}>← All documents</a>
        <span className="muted" role="status">{status}</span>
      </header>
      <input className="title" aria-label="Document title" value={title} maxLength={120}
        onChange={(e) => { setTitle(e.target.value); titleRef.current = e.target.value; changed(); }}
        onBlur={() => { if (!title.trim()) { setTitle('Untitled'); titleRef.current = 'Untitled'; } }} />
      <p className="muted">{doc.isOwner ? 'You own this document' : `Shared with you by ${doc.ownerName}`}</p>
      {error && <p className="error" role="alert">{error}</p>}
      {editor && <Toolbar editor={editor} onSave={save} />}
      <EditorContent editor={editor} className="page" />
      {doc.isOwner && <Sharing doc={doc} />}
    </main>
  );
}

function Toolbar({ editor, onSave }: { editor: Editor; onSave: () => void }) {
  const chain = () => editor.chain().focus();
  const items = [
    { label: 'Bold', name: 'bold', run: () => chain().toggleBold().run() },
    { label: 'Italic', name: 'italic', run: () => chain().toggleItalic().run() },
    { label: 'Underline', name: 'underline', run: () => chain().toggleUnderline().run() },
    { label: 'H1', name: 'heading', attrs: { level: 1 }, run: () => chain().toggleHeading({ level: 1 }).run() },
    { label: 'H2', name: 'heading', attrs: { level: 2 }, run: () => chain().toggleHeading({ level: 2 }).run() },
    { label: 'H3', name: 'heading', attrs: { level: 3 }, run: () => chain().toggleHeading({ level: 3 }).run() },
    { label: 'Bulleted list', name: 'bulletList', run: () => chain().toggleBulletList().run() },
    { label: 'Numbered list', name: 'orderedList', run: () => chain().toggleOrderedList().run() },
  ];
  const active = useEditorState({
    editor,
    selector: ({ editor }) => items.map((i) => editor.isActive(i.name, i.attrs)),
  });
  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {items.map((item, index) => (
        <button key={item.label} aria-pressed={active[index]}
          onMouseDown={(e) => e.preventDefault()} onClick={item.run}>
          {item.label}
        </button>
      ))}
      <button onClick={() => chain().undo().run()}>Undo</button>
      <button onClick={() => chain().redo().run()}>Redo</button>
      <button className="primary" onClick={onSave}>Save</button>
    </div>
  );
}

function Sharing({ doc }: { doc: Doc }) {
  const url = `/api/documents/${doc.id}/shares`;
  const router = useRouter();
  const [people, setPeople] = useState(doc.sharedWith);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  async function run(work: () => Promise<unknown>) {
    setError('');
    try { await work(); } catch (e) { setError((e as Error).message); }
  }

  return (
    <section>
      <h2>Sharing</h2>
      <form onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const user = await api<User>(url, 'POST', { email });
          setPeople((list) => [...list.filter((p) => p.id !== user.id), user]);
          setEmail('');
        });
      }}>
        <input type="email" required placeholder="bob@example.com" aria-label="Email to share with"
          value={email} onChange={(e) => setEmail(e.target.value)} />
        <button>Share</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {people.length === 0 && <p className="muted">Only you have access.</p>}
      <ul className="docs">
        {people.map((p) => (
          <li key={p.id}>
            <span>{p.name} ({p.email}) can edit</span>
            <button onClick={() => run(async () => {
              await api(url, 'DELETE', { userId: p.id });
              setPeople((list) => list.filter((x) => x.id !== p.id));
            })}>Remove</button>
          </li>
        ))}
      </ul>
      <button className="danger" onClick={() => {
        if (confirm('Delete this document for everyone?'))
          run(async () => { await api(`/api/documents/${doc.id}`, 'DELETE'); router.push('/'); });
      }}>Delete document</button>
    </section>
  );
}
