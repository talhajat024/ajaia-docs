import { importFile, MAX_UPLOAD_BYTES } from '../../../../lib/content';
import { createDocument } from '../../../../lib/documents';
import { HttpError } from '../../../../lib/errors';
import { handle, requireUser } from '../../../../lib/http';

export const POST = (request: Request) =>
  handle(async () => {
    const user = await requireUser();
    const file = (await request.formData().catch(() => null))?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Choose a file to upload');
    if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, 'File must be 200 KB or smaller');
    const { title, content } = importFile(file.name, await file.text());
    return createDocument(user.id, title, content);
  });
