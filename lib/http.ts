import { cookies } from 'next/headers';
import { findUser, type User } from './documents';
import { HttpError } from './errors';

export const COOKIE = 'uid'; // mocked auth: see ARCHITECTURE.md

export async function currentUser(): Promise<User | undefined> {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? findUser(id) : undefined;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new HttpError(401, 'Please sign in');
  return user;
}

export async function body(request: Request): Promise<Record<string, unknown>> {
  const data = await request.json().catch(() => null);
  if (!data || typeof data !== 'object') throw new HttpError(400, 'Invalid request body');
  return data as Record<string, unknown>;
}

export async function handle(work: () => Promise<unknown>) {
  try {
    return Response.json((await work()) ?? { ok: true });
  } catch (error) {
    if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: 'Something went wrong' }, { status: 500 });
  }
}
