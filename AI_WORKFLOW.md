# AI workflow note

> Draft. Edit the marked parts so this describes what you actually did.

## Tools
Claude (Anthropic). _Add any others you used._

## Where AI sped up the work
Claude proposed the stack and scope, then wrote the application code, tests and
first drafts of the documentation.

## How it was verified
Run by Claude:
- 6 automated tests (access rules, stale saves, import, validation)
- Production build with type checking
- A scripted browser run: formatting survives reload, Markdown upload, sharing between users,
  blocked access for a third user

Not verified by that run: the Supabase/Vercel deployment.

_My own checks: describe what you tested by hand and on the live URL._

## What I changed or rejected
_Fill in with your own real changes after reviewing the code._

## My judgment calls
_Fill in: decisions you made, such as scope, stack or UX changes._
