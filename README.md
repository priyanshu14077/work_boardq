# Lanes

A single-user Trello replacement: one board per project, each stored as JSON. Public landing page at `/`, boards behind a password at `/boards`.

```sh
npm install
cp .env.example .env.local   # set APP_PASSWORD and BOARD_API_TOKEN
npm run dev                  # http://localhost:8791
```

Without `APP_PASSWORD`, local dev is open. In production it is required: with it missing, every board page stays locked.

## Deploy on Vercel

1. Import the repo in Vercel (framework: Next.js, no build settings to change).
2. Storage → create a **private** Blob store and connect it to the project. That sets `BLOB_READ_WRITE_TOKEN`.
3. Environment variables: `APP_PASSWORD` (long), `BOARD_API_TOKEN` (`openssl rand -hex 24`), optionally `SESSION_SECRET`.
4. Deploy, sign in, then upload your board JSON from `/new` (or Export JSON locally and upload it).

Storage: with `BLOB_READ_WRITE_TOKEN` set, boards live in Blob at `boards/<slug>.json`; without it, in `data/boards/`.
Saves are conditional on the blob's ETag, so two writers never overwrite each other.

- **New project**: `/new` → fill in the form, or upload/paste a JSON board. Shape: `public/template.json`.
  Required: `title`, `columns[]` (`id`, `name`), and per card `title` + `column`. Everything else is optional;
  missing card ids get `<idPrefix><n>`.
- **Board**: drag cards between columns, click to edit, `+` on a column to add, filters by area and owner,
  Export JSON (re-importable), Settings (rename, reorder, add or remove columns, labels, delete).
- Saves are rev-checked: if the file changed elsewhere, the page reloads it instead of overwriting.
  Open boards poll every 5 s, so edits from the CLI or an agent show up on their own.

## CLI

Talks to the app over HTTP, so it works against localhost or your deployment. Reads `BOARD_URL` and `BOARD_API_TOKEN` from the environment or `.env.local`.

```sh
npm run board -- list                                   # projects
npm run board -- list studio-site                    # cards by column
npm run board -- move studio-site V9 done
npm run board -- add studio-site next "Title" --area Infra --owner Me --notes "..."
```

`legacy/` (not in git) holds the original single-board Python version.
