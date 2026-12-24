import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USE_LOCAL = process.env.USE_LOCAL_STORAGE === 'true';
const LOCAL_ROOT = path.resolve(
  process.env.LOCAL_STORAGE_PATH || path.join(__dirname, '../../uploads')
);

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB

/** Allowed MIME types and common magic-byte signatures. */
const ALLOWED = [
  { mime: 'application/pdf', magic: [[0x25, 0x50, 0x44, 0x46]] },
  { mime: 'application/msword', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  { mime: 'application/vnd.ms-excel', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  { mime: 'application/vnd.ms-powerpoint', magic: [[0xd0, 0xcf, 0x11, 0xe0]] },
  { mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', magic: [[0x50, 0x4b, 0x03, 0x04]] },
  { mime: 'text/plain', magic: null },
  { mime: 'text/csv', magic: null },
  { mime: 'text/markdown', magic: null },
  { mime: 'image/jpeg', magic: [[0xff, 0xd8, 0xff]] },
  { mime: 'image/png', magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]] },
  { mime: 'image/gif', magic: [[0x47, 0x49, 0x46, 0x38, 0x37, 0x61], [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]] },
  { mime: 'image/webp', magic: [[0x52, 0x49, 0x46, 0x46]] },
  { mime: 'application/zip', magic: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]] },
  { mime: 'application/json', magic: null },
];

const ALLOWED_MIMES = new Set(ALLOWED.map((a) => a.mime));

let supabase = null;
if (!USE_LOCAL) {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
    console.warn(
      '[storage] USE_LOCAL_STORAGE is not true and Supabase env vars are missing. Falling back to local disk.'
    );
  } else {
    supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY);
  }
}

const BUCKET = 'documents';
const useLocal = USE_LOCAL || !supabase;

async function ensureLocalDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

function matchesMagic(buffer, signatures) {
  if (!signatures || signatures.length === 0) return true;
  return signatures.some((sig) => {
    if (buffer.length < sig.length) return false;
    return sig.every((byte, i) => buffer[i] === byte);
  });
}

/**
 * Validate file size, declared MIME, and (when available) magic bytes.
 */
export function validateFile(file) {
  if (!file) return { ok: false, error: 'No file provided' };
  if (file.size > MAX_SIZE) return { ok: false, error: 'File exceeds 10 MB limit' };
  if (!file.mimetype || !ALLOWED_MIMES.has(file.mimetype)) {
    return { ok: false, error: `File type not allowed (${file.mimetype || 'unknown'})` };
  }

  const rule = ALLOWED.find((a) => a.mime === file.mimetype);
  if (rule?.magic && file.buffer) {
    if (!matchesMagic(file.buffer, rule.magic)) {
      return { ok: false, error: 'File content does not match the declared type' };
    }
  }

  return { ok: true };
}

export async function uploadFile(file, documentId) {
  const ext = (file.originalname.split('.').pop() || 'bin')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10) || 'bin';
  const key = `${documentId}/${uuidv4()}.${ext}`;

  if (useLocal) {
    const fullPath = path.join(LOCAL_ROOT, key);
    await ensureLocalDir(path.dirname(fullPath));
    await fs.writeFile(fullPath, file.buffer);
    return { storageKey: key, size: file.size };
  }

  const { error } = await supabase.storage.from(BUCKET).upload(key, file.buffer, {
    contentType: file.mimetype,
    upsert: false,
  });
  if (error) throw new Error(`Storage upload failed: ${error.message}`);
  return { storageKey: key, size: file.size };
}

export async function getSignedDownloadUrl(storageKey, expiresIn = 60) {
  if (useLocal) {
    return `/documents/local-file/${encodeURIComponent(storageKey)}`;
  }

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storageKey, expiresIn);
  if (error) throw new Error(`Failed to create download URL: ${error.message}`);
  return data.signedUrl;
}

export async function readLocalFile(storageKey) {
  const fullPath = path.join(LOCAL_ROOT, storageKey);
  const resolved = path.resolve(fullPath);
  const rootResolved = path.resolve(LOCAL_ROOT);
  if (!resolved.startsWith(rootResolved + path.sep) && resolved !== rootResolved) {
    throw new Error('Invalid path');
  }
  return fs.readFile(resolved);
}

export async function deleteFile(storageKey) {
  if (useLocal) {
    try {
      await fs.unlink(path.join(LOCAL_ROOT, storageKey));
    } catch {
      /* ignore missing */
    }
    return;
  }
  const { error } = await supabase.storage.from(BUCKET).remove([storageKey]);
  if (error) console.error('Storage delete error:', error.message);
}

/** Delete multiple storage keys (best-effort). */
export async function deleteFiles(storageKeys) {
  if (!storageKeys?.length) return;
  if (useLocal) {
    await Promise.all(storageKeys.map((k) => deleteFile(k)));
    return;
  }
  const { error } = await supabase.storage.from(BUCKET).remove(storageKeys);
  if (error) console.error('Storage bulk delete error:', error.message);
}

export function isLocalStorage() {
  return useLocal;
}
