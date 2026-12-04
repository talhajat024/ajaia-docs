// All access rules live here, so every API route enforces the same ones.
import { randomUUID } from 'node:crypto';
import { db } from './db';
import { EMPTY_DOC, validateContent } from './content';
import { HttpError } from './errors';

export type User = { id: string; name: string; email: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const listUsers = () => db<User>('select * from users order by name');

export async function findUser(id: string) {
  return (await db<User>('select * from users where id = $1', [id]))[0];
}

function cleanTitle(title: unknown) {
  if (typeof title !== 'string' || !title.trim()) throw new HttpError(400, 'Title is required');
  if (title.trim().length > 120) throw new HttpError(400, 'Title must be 120 characters or fewer');
  return title.trim();
}

/** 404 (not 403) for strangers, so document ids are not confirmed to exist. */
async function access(userId: string, id: string) {
  if (!UUID.test(id)) throw new HttpError(404, 'Document not found');
  const [doc] = await db(
    `select d.*, u.name as owner_name from documents d join users u on u.id = d.owner_id
     where d.id = $1 and (d.owner_id = $2 or exists
       (select 1 from shares s where s.document_id = d.id and s.user_id = $2))`,
    [id, userId],
  );
  if (!doc) throw new HttpError(404, 'Document not found');
  return doc;
}

async function ownerOnly(userId: string, id: string) {
  const doc = await access(userId, id);
  if (doc.owner_id !== userId) throw new HttpError(403, 'Only the owner can do this');
  return doc;
}

export async function listDocuments(userId: string) {
  const rows = await db(
    `select d.id, d.title, d.owner_id, u.name as owner_name, d.updated_at
     from documents d join users u on u.id = d.owner_id
     where d.owner_id = $1 or exists
       (select 1 from shares s where s.document_id = d.id and s.user_id = $1)
     order by d.updated_at desc`,
    [userId],
  );
  return {
    owned: rows.filter((d) => d.owner_id === userId),
    shared: rows.filter((d) => d.owner_id !== userId),
  };
}

export async function createDocument(userId: string, title: unknown = 'Untitled', content: unknown = EMPTY_DOC) {
  const id = randomUUID();
  await db('insert into documents (id, owner_id, title, content) values ($1, $2, $3, $4)', [
    id, userId, cleanTitle(title), validateContent(content),
  ]);
  return { id };
}

export async function getDocument(userId: string, id: string) {
  const doc = await access(userId, id);
  const isOwner = doc.owner_id === userId;
  const sharedWith = isOwner
    ? await db<User>(
        `select u.* from shares s join users u on u.id = s.user_id
         where s.document_id = $1 order by u.name`, [id])
    : [];
  return {
    id: doc.id as string,
    title: doc.title as string,
    content: JSON.parse(doc.content),
    version: doc.version as number,
    ownerName: doc.owner_name as string,
    isOwner,
    sharedWith,
  };
}

/** Optimistic locking: a save based on a stale version is rejected, not silently applied. */
export async function updateDocument(
  userId: string, id: string, input: { title?: unknown; content?: unknown; version?: unknown },
) {
  const doc = await access(userId, id);
  if (!Number.isInteger(input.version)) throw new HttpError(400, 'Version is required');
  const title = input.title === undefined ? doc.title : cleanTitle(input.title);
  const content = input.content === undefined ? doc.content : validateContent(input.content);
  const [saved] = await db(
    `update documents set title = $1, content = $2, version = version + 1, updated_at = now()
     where id = $3 and version = $4 returning version`,
    [title, content, id, input.version],
  );
  if (!saved) throw new HttpError(409, 'Someone else saved this document. Reload to get their changes.');
  return { version: saved.version as number };
}

export async function deleteDocument(userId: string, id: string) {
  await ownerOnly(userId, id);
  await db('delete from documents where id = $1', [id]);
}

export async function shareDocument(userId: string, id: string, email: unknown) {
  await ownerOnly(userId, id);
  const [target] = await db<User>('select * from users where email = $1', [
    String(email ?? '').trim().toLowerCase(),
  ]);
  if (!target) throw new HttpError(404, 'No user with that email');
  if (target.id === userId) throw new HttpError(400, 'You already own this document');
  await db('insert into shares (document_id, user_id) values ($1, $2) on conflict do nothing', [id, target.id]);
  return target;
}

export async function unshareDocument(userId: string, id: string, targetId: unknown) {
  await ownerOnly(userId, id);
  await db('delete from shares where document_id = $1 and user_id = $2', [id, String(targetId ?? '')]);
}
