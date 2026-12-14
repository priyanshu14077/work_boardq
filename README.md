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

## Ask AI

With `GEMINI_API_KEY` set, each board gets an **Ask AI** panel: describe an update in plain words and Gemini proposes
changes (add, move, edit, delete cards; add columns). Every change is checked against the board, shown with a
checkbox (deletes unticked by default), and saved only when you press Apply. **New board → Describe it** drafts a whole
board from requirements and opens it in the JSON preview. The key stays on the server.

## CLI

Talks to the app over HTTP, so it works against localhost or your deployment. Reads `BOARD_URL` and `BOARD_API_TOKEN` from the environment or `.env.local`.

```sh
npm run board -- list                                   # projects
npm run board -- list studio-site                    # cards by column
npm run board -- move studio-site V9 done
npm run board -- add studio-site next "Title" --area Infra --owner Me --notes "..."
```

`legacy/` (not in git) holds the original single-board Python version.
