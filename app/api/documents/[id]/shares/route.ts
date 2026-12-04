import { shareDocument, unshareDocument } from '../../../../../lib/documents';
import { body, handle, requireUser } from '../../../../../lib/http';

type Context = { params: Promise<{ id: string }> };

export const POST = (request: Request, { params }: Context) =>
  handle(async () => shareDocument((await requireUser()).id, (await params).id, (await body(request)).email));

export const DELETE = (request: Request, { params }: Context) =>
  handle(async () => unshareDocument((await requireUser()).id, (await params).id, (await body(request)).userId));
