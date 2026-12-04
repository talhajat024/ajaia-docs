# Architecture note

    Browser (React + TipTap) -> Next.js API routes -> lib/documents.ts -> Postgres

One TypeScript codebase and one deployment.

## What I prioritized
1. A reliable edit, save and reopen loop.
2. Access rules enforced on the server, all in `lib/documents.ts`.
3. A deployable build with a test of those rules.

## Decisions
- **TipTap:** provides the required formatting; content is stored as structured JSON.
- **Content validation:** the server checks every save against the editor schema and size limit.
- **Postgres:** Supabase when deployed; PGlite (embedded Postgres) locally and in tests, same SQL.
- **Data model:** `users`, `documents` (with `owner_id`, `version`), `shares`.
- **Permissions:** owners can edit, share and delete; shared users can edit and rename.
  Users without access get 404.
- **Concurrency:** optimistic locking with a version number.
- **Import:** Markdown is converted token by token into editor nodes; no uploaded HTML is rendered.

## Deliberate cuts
- **Authentication is mocked.** The cookie holds a plain user id and can be forged.
  This is not safe for real data; production needs real sessions.
- No real-time collaboration, comments, version history, view-only role or `.docx` import.
- Schema is created at startup rather than through migrations.
- Import drops link URLs, and keeps tables and raw HTML as plain text.

## Next 2-4 hours
Real authentication, viewer/editor roles, `.docx` import, browser tests in CI.
