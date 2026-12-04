import { cookies } from 'next/headers';
import { findUser, listUsers } from '../../../lib/documents';
import { HttpError } from '../../../lib/errors';
import { body, COOKIE, currentUser, handle } from '../../../lib/http';

export const GET = () =>
  handle(async () => ({ user: (await currentUser()) ?? null, users: await listUsers() }));

export const POST = (request: Request) =>
  handle(async () => {
    const user = await findUser(String((await body(request)).userId));
    if (!user) throw new HttpError(400, 'Unknown user');
    (await cookies()).set(COOKIE, user.id, {
      httpOnly: true, sameSite: 'lax', path: '/', secure: process.env.VERCEL === '1',
    });
  });

export const DELETE = () =>
  handle(async () => {
    (await cookies()).delete(COOKIE);
  });
