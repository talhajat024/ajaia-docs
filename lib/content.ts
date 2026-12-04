import { getSchema, type JSONContent } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { marked, type Token } from 'marked';
import { HttpError } from './errors';

const schema = getSchema([StarterKit]);
export const MAX_CONTENT_CHARS = 500_000;
export const MAX_UPLOAD_BYTES = 200_000;
export const EMPTY_DOC: JSONContent = { type: 'doc', content: [{ type: 'paragraph' }] };

/** Reject anything the editor itself could not have produced. */
export function validateContent(content: unknown): string {
  const text = JSON.stringify(content) ?? '';
  if (text.length > MAX_CONTENT_CHARS) throw new HttpError(413, 'Document is too large');
  try {
    const node = schema.nodeFromJSON(content);
    if (node.type.name !== 'doc') throw new Error('not a doc');
    node.check();
    node.descendants((child) => {
      for (const mark of child.marks) {
        if (mark.type.name === 'link' && !/^(https?:|mailto:)/i.test(mark.attrs.href ?? ''))
          throw new Error('unsafe link');
      }
    });
  } catch {
    throw new HttpError(400, 'Invalid document content');
  }
  return text;
}

type Mark = { type: string };

const decode = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
   .replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function inline(tokens: any[], marks: Mark[] = []): JSONContent[] {
  return tokens.flatMap((t): JSONContent[] => {
    if (t.type === 'strong') return inline(t.tokens, [...marks, { type: 'bold' }]);
    if (t.type === 'em') return inline(t.tokens, [...marks, { type: 'italic' }]);
    if (t.type === 'del') return inline(t.tokens, [...marks, { type: 'strike' }]);
    if (t.type === 'br') return [{ type: 'hardBreak' }];
    if (t.tokens?.length) return inline(t.tokens, marks); // links keep their text only
    const text = decode(t.text ?? t.raw ?? '').replace(/\n/g, ' ');
    return text ? [{ type: 'text', text, ...(marks.length ? { marks } : {}) }] : [];
  });
}

const paragraph = (content: JSONContent[]): JSONContent =>
  content.length ? { type: 'paragraph', content } : { type: 'paragraph' };

function blocks(tokens: Token[]): JSONContent[] {
  return tokens.flatMap((t: any): JSONContent[] => {
    switch (t.type) {
      case 'space':
        return [];
      case 'heading':
        return [{ type: 'heading', attrs: { level: Math.min(t.depth, 3) }, content: inline(t.tokens) }];
      case 'paragraph':
      case 'text':
        return [paragraph(inline(t.tokens ?? [t]))];
      case 'list':
        return [{
          type: t.ordered ? 'orderedList' : 'bulletList',
          content: t.items.map((item: any) => {
            const children = blocks(item.tokens.filter((x: any) => x.type !== 'checkbox'));
            // a list item must start with a paragraph
            if (children[0]?.type !== 'paragraph') children.unshift(paragraph([]));
            return { type: 'listItem', content: children };
          }),
        }];
      case 'blockquote': {
        const children = blocks(t.tokens);
        return [{ type: 'blockquote', content: children.length ? children : [paragraph([])] }];
      }
      case 'code':
        return [{ type: 'codeBlock', content: t.text ? [{ type: 'text', text: t.text }] : [] }];
      case 'hr':
        return [{ type: 'horizontalRule' }];
      default:
        // tables, raw HTML, etc. are kept as plain text and never rendered as HTML
        return [paragraph(inline([{ type: 'text', text: t.raw.trim() }]))];
    }
  });
}

/** Turn an uploaded .txt or .md file into a title and editor content. */
export function importFile(filename: string, text: string): { title: string; content: JSONContent } {
  const match = /^(.*)\.(txt|md)$/i.exec(filename);
  if (!match) throw new HttpError(415, 'Only .txt and .md files are supported');
  if (new TextEncoder().encode(text).length > MAX_UPLOAD_BYTES)
    throw new HttpError(413, 'File must be 200 KB or smaller');
  if (text.includes('\u0000') || text.includes('�'))
    throw new HttpError(400, 'File must be UTF-8 text');
  const source = text.replace(/\r\n?/g, '\n');
  const content =
    match[2].toLowerCase() === 'md'
      ? blocks(marked.lexer(source))
      : source.split('\n').map((line) => paragraph(line ? [{ type: 'text', text: line }] : []));
  return {
    title: match[1].trim().slice(0, 120) || 'Imported document',
    content: content.length ? { type: 'doc', content } : EMPTY_DOC,
  };
}
