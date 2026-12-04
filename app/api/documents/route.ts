import { createDocument, listDocuments } from '../../../lib/documents';
import { handle, requireUser } from '../../../lib/http';

export const GET = () => handle(async () => listDocuments((await requireUser()).id));
export const POST = () => handle(async () => createDocument((await requireUser()).id));
