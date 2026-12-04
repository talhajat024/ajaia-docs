import { deleteDocument, getDocument, updateDocument } from '../../../../lib/documents';
import { body, handle, requireUser } from '../../../../lib/http';

type Context = { params: Promise<{ id: string }> };

export const GET = (_: Request, { params }: Context) =>
  handle(async () => getDocument((await requireUser()).id, (await params).id));

export const PATCH = (request: Request, { params }: Context) =>
  handle(async () => updateDocument((await requireUser()).id, (await params).id, await body(request)));

export const DELETE = (_: Request, { params }: Context) =>
  handle(async () => deleteDocument((await requireUser()).id, (await params).id));
