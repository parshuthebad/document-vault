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

### Option A: Local (Docker Postgres + local disk storage)

```bash
# 1. Clone repo & start Postgres
cd document-vault
docker compose up -d

# 2. Backend (Terminal 1)
cd server
cp .env.example .env
# .env already defaults to local Postgres + USE_LOCAL_STORAGE=true
npm install
npm run setup          # prisma generate + db push + seed demo users
npm run dev            # http://localhost:3001

# 3. Frontend (Terminal 2)
cd client
npm install
npm run dev            # http://localhost:5173