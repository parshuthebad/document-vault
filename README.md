# Shared Document Vault

A web app for storing and sharing files with **per-document permissions**, version history, temporary share links, audit log, and permanent purge.

## Features

- **Accounts** — register, login, logout, password reset
- **Documents** — upload (drag & drop), list, search, rename, download, soft-delete
- **Permanent delete** — purge from trash (removes DB rows + storage files)
- **Sharing** — grant Editor or Viewer access by email
- **Versions** — upload new versions, restore older ones
- **Share links** — view-only links with expiry, revoke, one-time token display + copy
- **Audit log** — owners see who did what and when
- **Local storage mode** — run without Supabase for development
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

## Quick start (local, no cloud)

```bash
# 1. Start Postgres
docker compose up -d

# 2. Backend
cd server
cp .env.example .env
# .env already defaults to local Postgres + USE_LOCAL_STORAGE=true
npm install
npm run setup          # prisma generate + db push + seed demo users
npm run dev            # http://localhost:3001

# 3. Frontend (new terminal)
cd client
npm install
npm run dev            # http://localhost:5173
```

### Demo accounts (after seed)

| Email               | Password     |
|---------------------|--------------|
| alice@example.com   | password123  |
| bob@example.com     | password123  |
| carol@example.com   | password123  |

Log in as Alice, upload a file, then share it with Bob (editor) or Carol (viewer).

## Project structure

```
vault/
├── docker-compose.yml      # Postgres 16
├── client/                 # React app
│   ├── src/
│   │   ├── pages/
│   │   ├── components/     # Layout, Toast
│   │   ├── api.js
│   │   ├── utils.js
│   │   └── AuthContext.jsx
│   └── ...
├── server/
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── lib/prisma.js   # shared Prisma client
│   │   ├── utils/          # sanitize, errors
│   │   ├── routes/         # auth, documents, share
│   │   ├── middleware/
│   │   ├── services/       # storage (local + Supabase), audit
│   │   ├── seed.js
│   │   └── index.js
│   └── .env.example
└── README.md
```

## Environment variables

| Variable               | Description |
|------------------------|-------------|
| `DATABASE_URL`         | PostgreSQL connection string |
| `JWT_SECRET`           | Long random string for JWT (**required**, min 16 chars) |
| `SUPABASE_URL`         | Supabase project URL (optional if local) |
| `SUPABASE_SERVICE_KEY` | Service role key (optional if local) |
| `CLIENT_URL`           | Frontend origin for CORS + share link URLs |
| `USE_LOCAL_STORAGE`    | `true` = store files on disk under `./uploads` |
| `LOCAL_STORAGE_PATH`   | Override upload directory |
| `PORT`                 | Backend port (default `3001`) |
| `NODE_ENV`             | `development` or `production` |

## Production notes

1. Set `USE_LOCAL_STORAGE=false` and configure Supabase (private bucket named `documents`).
2. Use a strong `JWT_SECRET` (≥ 32 random chars) and `NODE_ENV=production`.
3. Deploy backend (Render/Fly/etc.) and frontend (Vercel). Keep cookies same-site or proxy API under the same domain.
4. Run `npx prisma migrate deploy` (or `db push`) on the production database.
5. Error responses never leak internal stack traces when `NODE_ENV=production`.

## Security

- Single shared Prisma client (no connection-pool exhaustion)
- Permissions enforced on the server only
- Passwords hashed with bcrypt (cost 12)
- JWT in httpOnly cookies (`Secure` + `SameSite` in production)
- Rate limiting on auth endpoints and public share links
- File type allow-list + magic-byte checks + 10 MB limit
- Share / reset tokens stored as SHA-256 hashes (raw token shown once)
- Unauthorized document access → **404** (not 403)
- Parameterised queries via Prisma
- Path-traversal protection for local file serving
- Sanitized Content-Disposition filenames
- Permanent delete cleans up storage keys

## API (summary)

Key endpoints:

- `POST /auth/register|login|logout|forgot|reset`
- `GET  /auth/me`
- `GET  /documents` — owned + shared (supports `?q=&page=&limit=`)
- `GET  /documents/trash`
- `POST /documents` — upload
- `GET  /documents/:id` — details
- `GET  /documents/:id/download`
- `PATCH /documents/:id` — rename
- `POST /documents/:id/versions`
- `POST /documents/:id/versions/:vid/restore`
- `PUT  /documents/:id/permissions`
- `DELETE /documents/:id/permissions`
- `POST /documents/:id/links`
- `DELETE /documents/:id/links/:linkId`
- `GET  /documents/:id/audit`
- `DELETE /documents/:id` — soft delete
- `POST /documents/:id/restore`
- `DELETE /documents/:id/permanent` — hard delete + storage cleanup
- `GET  /share/:token`
- `GET  /share/:token/download`

## Limitations (v1)

No real-time editing, folders, virus scanning, or email delivery for password reset (token is logged to the server console in development only).

## Future scope

Folders, previews, comments, 2FA, virus scanning, email notifications, background purge of expired share links.
