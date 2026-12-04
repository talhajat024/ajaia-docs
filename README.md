# Ajaia Docs

A lightweight collaborative document editor: Next.js, TypeScript, TipTap, Postgres.

**Live URL:** https://ajaia-docs-three-phi.vercel.app/

## Run locally
Requires Node 20.9+ (developed on Node 22). No database setup needed.

    npm install
    npm run dev      # http://localhost:3000
    npm test

Without `DATABASE_URL`, data is stored in an embedded Postgres in `./.data`
(delete that folder to reset).

## Test accounts
No passwords. Pick a user on the sign-in screen.

| User | Email |
|---|---|
| Alice | alice@example.com |
| Bob | bob@example.com |
| Carol | carol@example.com |

## Review the sharing flow
1. Sign in as Alice, create a document, share it with bob@example.com.
2. Click **All documents**, **Switch user**, choose Bob. It appears under **Shared with me**.
3. Switch to Carol. The document is not listed, and opening its URL shows "Document not found".

## Features
- Create, rename, edit, delete (owner), autosave plus a Save button
- Bold, italic, underline, H1-H3, bulleted and numbered lists, undo/redo
- Upload `.txt` or `.md` (UTF-8, up to 200 KB) as a new document. `.docx` is not supported.
- Owner can grant and remove edit access
- A stale save is rejected with a message instead of overwriting newer work

## Deploy (Vercel + Supabase)
1. Create a Supabase project. Under **Connect**, copy the **Transaction pooler** connection string
   and put your database password into it.
2. Push this folder to a GitHub repository and import it in Vercel.
3. Add the environment variable `DATABASE_URL` in Vercel, then deploy.

Tables and test users are created automatically on first request.
