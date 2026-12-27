# Shared Document Vault

A web app for storing and sharing files with **per-document permissions**, version history, temporary share links, audit log, and permanent purge.

## Features

- **Accounts** — register, login, logout, password reset
- **Documents** — upload (drag & drop), list, search, rename, download, soft-delete
- **Workspace** — dashboard, favorites, tags, activity feed, and profile security settings
- **Permanent delete** — purge from trash (removes DB rows + storage files)
- **Sharing** — grant Editor or Viewer access by email
- **Versions** — upload new versions, restore older ones
- **Share links** — view-only links with expiry, revoke, one-time token display + copy
- **Audit log** — owners see who did what and when
- **Local storage mode** — run without Supabase Storage for development
- **Pagination** — document lists and audit log

### Roles

| Action               | Owner | Editor | Viewer |
|----------------------|-------|--------|--------|
| View / download      | ✓     | ✓      | ✓      |
| Upload new version   | ✓     | ✓      |        |
| Restore version      | ✓     | ✓      |        |
| Rename               | ✓     | ✓      |        |
| Share / change roles | ✓     |        |        |
| Soft delete (trash)  | ✓     |        |        |
| Permanent delete     | ✓     |        |        |
| See audit log        | ✓     |        |        |

## Tech stack

| Layer        | Technology                        |
|--------------|-----------------------------------|
| Frontend     | React (Vite), Tailwind CSS        |
| Backend      | Node.js, Express                  |
| Database     | PostgreSQL + Prisma               |
| File storage | Supabase Storage **or** local disk|
| Auth         | JWT in httpOnly cookies, bcrypt   |

## Quick start

### Run the configured local setup

The local PostgreSQL instance listens on port `5433`. In one terminal, start
the backend from the workspace root:

```powershell
npm --prefix document-vault/server run start:local
```

In a second terminal, start the frontend:

```powershell
npm --prefix document-vault/client run dev -- --host 127.0.0.1
```

Open `http://localhost:5173`. The backend uses `server/.env.local` for the
local database and `server/.env` for Brevo settings. Keep real credentials out
of both `.env.example` files.


### Password reset email

Password reset uses Brevo's transactional email API (`POST /v3/smtp/email`),
not an email campaign. Set `BREVO_API_KEY` in `server/.env` to a Brevo API v3
key and configure `BREVO_SENDER_EMAIL` as a sender address verified in Brevo.
Optionally set `BREVO_SENDER_NAME`; set `CLIENT_URL` to the frontend URL users
will open. Keep the API key out of source control and `.env.example`. In
development, if Brevo rejects the request, the backend prints a local reset
link to its terminal. Production requires a valid API key and verified sender.

After adding document tags and favorites, apply schema changes with
`npm --prefix document-vault/server run db:push:local`.
