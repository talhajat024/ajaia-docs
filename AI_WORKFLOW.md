# AI workflow note

## Tools
Claude (Anthropic).

## Where AI sped up the work
Claude suggested the stack and scope, wrote the application code and tests,
drafted the documentation and guided me through deployment.

## What I did
- Created the Supabase database and configured the connection string
- Pushed the code to GitHub and deployed it on Vercel
- Checked the live application

## What I changed or rejected
I did not change the application code Claude generated. My edits were to the
project documentation, including adding the live URL.

## How it was verified
Run by Claude before deployment, locally:
- 6 automated tests (access rules, stale saves, import, validation)
- Production build with type checking
- Scripted browser run: formatting after reload, Markdown upload, sharing,
  blocked access for a third user

Checked by me on the live URL:
- Signed in as the seeded users (Alice, Bob, Carol)
- Created and renamed a document
- Applied bold, italic, underline, headings, bulleted and numbered lists
- Refreshed the page and confirmed content and formatting were kept
- Uploaded a .md file and opened it as a new document
- Shared a document with Bob and saw it under "Shared with me"
- Edited it as Bob and saw the change as Alice
- Confirmed Carol could not see the shared document

## Judgment calls
Claude proposed these and I went ahead with them: mocked login, .txt/.md upload
only, no real-time collaboration, and server-side permission checks.