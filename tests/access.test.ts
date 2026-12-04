import { beforeAll, describe, expect, it } from 'vitest';

process.env.PGLITE_DIR = 'memory://';
delete process.env.DATABASE_URL;

const docs = await import('../lib/documents');
const { importFile, validateContent } = await import('../lib/content');

const text = (value: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: value, marks: [{ type: 'underline' }] }] }],
});

describe('document access and persistence', () => {
  let id: string;
  beforeAll(async () => {
    id = (await docs.createDocument('alice', 'Plan', text('hello'))).id;
  });

  it('hides a document from users without access', async () => {
    await expect(docs.getDocument('bob', id)).rejects.toMatchObject({ status: 404 });
    await expect(docs.updateDocument('bob', id, { title: 'x', version: 1 })).rejects.toMatchObject({ status: 404 });
    expect((await docs.listDocuments('bob')).shared).toHaveLength(0);
  });

  it('lets only the owner share, and a shared user edit with formatting kept', async () => {
    await docs.shareDocument('alice', id, 'BOB@example.com');
    expect((await docs.listDocuments('bob')).shared).toHaveLength(1);
    await expect(docs.shareDocument('bob', id, 'carol@example.com')).rejects.toMatchObject({ status: 403 });
    await expect(docs.deleteDocument('bob', id)).rejects.toMatchObject({ status: 403 });

    await docs.updateDocument('bob', id, { content: text('edited'), version: 1 });
    expect((await docs.getDocument('alice', id)).content).toEqual(text('edited'));
  });

  it('rejects a stale save instead of overwriting', async () => {
    await expect(docs.updateDocument('alice', id, { content: text('old'), version: 1 }))
      .rejects.toMatchObject({ status: 409 });
  });

  it('removes access when unshared', async () => {
    await docs.unshareDocument('alice', id, 'bob');
    await expect(docs.getDocument('bob', id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('file import and validation', () => {
  it('converts markdown into valid editor content', () => {
    const { title, content } = importFile(
      'notes.md', '# Title\n\nSome **bold** and *italic* & more\n\n- one\n- two\n\n1. first\n\n> quote\n\n```\ncode\n```\n\n<script>x</script>');
    expect(title).toBe('notes');
    expect(content.content!.map((n) => n.type)).toEqual(
      ['heading', 'paragraph', 'bulletList', 'orderedList', 'blockquote', 'codeBlock', 'paragraph']);
    expect(() => validateContent(content)).not.toThrow();
  });

  it('rejects unsupported files and malformed content', () => {
    expect(() => importFile('photo.png', 'x')).toThrow('Only .txt and .md');
    expect(() => validateContent({ type: 'doc', content: [{ type: 'iframe' }] })).toThrow('Invalid');
  });
});
