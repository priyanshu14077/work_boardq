# Lanes

A single-user Trello replacement: one board per project, each stored as JSON. Public landing page at `/`, boards behind a password at `/boards`.

```sh
npm install
cp .env.example .env.local   # fill in the Neon values
npm run dev                  # http://localhost:8791
```

Sign-in is Neon Auth (email + password). Without the Neon Auth variables, local dev is open; in production every
board page stays locked until they are set. The first time, use "Create account" on `/login`.

## Deploy on Vercel

1. Import the repo in Vercel (framework: Next.js, no build settings to change).
2. Environment variables: `DATABASE_URL` (Neon pooled string), `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET`,
   and optionally `BOARD_API_TOKEN`.
3. Deploy, open `/login`, create your account, then upload your board JSON from `/new`.

Storage: with `DATABASE_URL` set, each board is a row in the `boards` table (created on first use), JSON in a `jsonb`
column. Saves only land if the row is still at the version that was read, so two writers never overwrite each other.
Without it, boards are files in `data/boards/`.

## Describe it, and Ask AI

Both need `GEMINI_API_KEY` (server-side only).

- **Describe it** (the dashboard box, or **New board**): write what the project is in your own words. The board drafts
  itself live, column by column, then you can ask for changes ("Sam owns testing", "add a QA column") before you
  create it. Nothing is saved until you press Create.
- **Ask AI** on a board (⌘J): tell it what happened. The reply streams in, then it lists the exact changes with
  checkboxes (deletes start unticked) and applies them only when you press Apply. Changed cards glow briefly.

Answers stream as NDJSON from `/api/draft` and `/api/projects/<slug>/chat`. Models are tried in order
(`gemini-3.5-flash`, `3.6-flash`, `3.5-flash-lite`); one that is overloaded or silent for 15 s is skipped.
Set `GEMINI_MODEL` to try another first.

## CLI

Talks to the app over HTTP, so it works against localhost or your deployment. Reads `BOARD_URL` and `BOARD_API_TOKEN` from the environment or `.env.local`.

```sh
npm run board -- list                                   # projects
npm run board -- list studio-site                    # cards by column
npm run board -- move studio-site V9 done
npm run board -- add studio-site next "Title" --area Infra --owner Me --notes "..."
```

`legacy/` (not in git) holds the original single-board Python version.
