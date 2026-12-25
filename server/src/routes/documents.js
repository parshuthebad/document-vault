import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import {
  validateFile,
  uploadFile,
  getSignedDownloadUrl,
  readLocalFile,
  isLocalStorage,
  deleteFiles,
} from '../services/storage.js';
import { logAction } from '../services/audit.js';
import { sanitizeFilename, isValidEmail } from '../utils/sanitize.js';
import { sendError } from '../utils/errors.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(query.limit, 10) || DEFAULT_PAGE_SIZE));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

router.use(requireAuth);

// GET /documents/favorites — documents saved by the current user
router.get('/favorites', async (req, res) => {
  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.user.id, document: { deletedAt: null } },
      include: {
        document: {
          include: {
            versions: { orderBy: { createdAt: 'desc' }, take: 1 },
            owner: { select: { id: true, email: true } },
            permissions: { where: { userId: req.user.id } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      documents: favorites.map(({ document }) => ({
        ...document,
        role: document.ownerId === req.user.id
          ? 'owner'
          : (document.permissions[0]?.role || 'viewer'),
        latestVersion: document.versions[0] || null,
        versions: undefined,
        permissions: undefined,
      })),
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load favorites', err);
  }
});

// GET /documents/local-file/:key — serve file from local disk (dev mode only)
router.get('/local-file/*', async (req, res) => {
  try {
    if (!isLocalStorage()) {
      return res.status(404).json({ error: 'Not found' });
    }
    const storageKey = decodeURIComponent(req.params[0] || '');
    if (!storageKey || storageKey.includes('..')) {
      return res.status(404).json({ error: 'File not found' });
    }

    const version = await prisma.version.findFirst({
      where: { storageKey },
      include: {
        document: {
          include: {
            permissions: { where: { userId: req.user.id } },
          },
        },
      },
    });
    if (!version || version.document.deletedAt) {
      return res.status(404).json({ error: 'File not found' });
    }
    const doc = version.document;
    const isOwner = doc.ownerId === req.user.id;
    const hasPerm = doc.permissions.length > 0;
    if (!isOwner && !hasPerm) {
      return res.status(404).json({ error: 'File not found' });
    }

    const buffer = await readLocalFile(storageKey);
    const filename = sanitizeFilename(doc.name);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    return sendError(res, 500, 'Failed to serve file', err);
  }
});

// GET /documents — list owned + shared (not deleted)
router.get('/', async (req, res) => {
  try {
    const { q } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const nameFilter = q ? { name: { contains: q, mode: 'insensitive' } } : {};

    const whereOwned = {
      ownerId: req.user.id,
      deletedAt: null,
      ...nameFilter,
    };
    const whereShared = {
      deletedAt: null,
      permissions: { some: { userId: req.user.id } },
      ...nameFilter,
    };

    const [owned, shared, ownedCount, sharedCount] = await Promise.all([
      prisma.document.findMany({
        where: whereOwned,
        include: {
          versions: { orderBy: { createdAt: 'desc' }, take: 1 },
          owner: { select: { id: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.document.findMany({
        where: whereShared,
        include: {
          versions: { orderBy: { createdAt: 'desc' }, take: 1 },
          owner: { select: { id: true, email: true } },
          permissions: { where: { userId: req.user.id } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.document.count({ where: whereOwned }),
      prisma.document.count({ where: whereShared }),
    ]);

    const ownedMapped = owned.map((d) => ({
      ...d,
      role: 'owner',
      latestVersion: d.versions[0] || null,
      versions: undefined,
    }));
    const sharedMapped = shared.map((d) => ({
      ...d,
      role: d.permissions[0]?.role || 'viewer',
      latestVersion: d.versions[0] || null,
      versions: undefined,
      permissions: undefined,
    }));

    res.json({
      owned: ownedMapped,
      shared: sharedMapped,
      pagination: {
        page,
        limit,
        ownedTotal: ownedCount,
        sharedTotal: sharedCount,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to list documents', err);
  }
});

// GET /documents/trash
router.get('/trash', async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const where = { ownerId: req.user.id, deletedAt: { not: null } };

    const [docs, total] = await Promise.all([
      prisma.document.findMany({
        where,
        include: {
          versions: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
        orderBy: { deletedAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.document.count({ where }),
    ]);

    res.json({
      documents: docs.map((d) => ({
        ...d,
        latestVersion: d.versions[0] || null,
        versions: undefined,
      })),
      pagination: { page, limit, total },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to list trash', err);
  }
});

// POST /documents — upload new document
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const validation = validateFile(req.file);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const name = (req.body.name || req.file.originalname || 'untitled').trim().slice(0, 255);

    const document = await prisma.document.create({
      data: {
        ownerId: req.user.id,
        name,
      },
    });

    const { storageKey, size } = await uploadFile(req.file, document.id);

    const version = await prisma.version.create({
      data: {
        documentId: document.id,
        storageKey,
        size,
        uploadedBy: req.user.id,
      },
    });

    await logAction(req.user.id, document.id, 'upload');

    res.status(201).json({
      document: {
        ...document,
        role: 'owner',
        latestVersion: version,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Upload failed', err);
  }
});

// GET /documents/:id — details
router.get('/:id', requireRole('viewer'), async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({
      where: { id: req.params.id },
      include: {
        owner: { select: { id: true, email: true } },
        versions: {
          orderBy: { createdAt: 'desc' },
          include: { uploader: { select: { id: true, email: true } } },
        },
        permissions: {
          include: { user: { select: { id: true, email: true } } },
        },
        favorites: {
          where: { userId: req.user.id },
          select: { userId: true },
        },
        shareLinks: {
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { expiresAt: 'desc' },
          select: {
            id: true,
            expiresAt: true,
            // never return tokenHash
          },
        },
      },
    });

    res.json({
      document: {
        ...doc,
        role: req.userRole,
        isFavorite: doc.favorites.length > 0,
        favorites: undefined,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load document', err);
  }
});

// GET /documents/:id/download
router.get('/:id/download', requireRole('viewer'), async (req, res) => {
  try {
    const latest = await prisma.version.findFirst({
      where: { documentId: req.params.id },
      orderBy: { createdAt: 'desc' },
    });
    if (!latest) {
      return res.status(404).json({ error: 'No version available' });
    }

    const url = await getSignedDownloadUrl(latest.storageKey, 60);
    await logAction(req.user.id, req.params.id, 'download');

    res.json({ url, expiresIn: 60 });
  } catch (err) {
    return sendError(res, 500, 'Download failed', err);
  }
});

// PUT /documents/:id/favorite — idempotently save or remove a favorite
router.put('/:id/favorite', requireRole('viewer'), async (req, res) => {
  try {
    if (typeof req.body.favorite !== 'boolean') {
      return res.status(400).json({ error: 'favorite must be true or false' });
    }

    const where = {
      userId_documentId: { userId: req.user.id, documentId: req.params.id },
    };
    if (req.body.favorite) {
      await prisma.favorite.upsert({
        where,
        update: {},
        create: { userId: req.user.id, documentId: req.params.id },
      });
    } else {
      await prisma.favorite.deleteMany({
        where: { userId: req.user.id, documentId: req.params.id },
      });
    }
    res.json({ favorite: req.body.favorite });
  } catch (err) {
    return sendError(res, 500, 'Failed to update favorite', err);
  }
});

// PUT /documents/:id/tags — replace a document's tags
router.put('/:id/tags', requireRole('editor'), async (req, res) => {
  try {
    const { tags } = req.body;
    if (!Array.isArray(tags) || tags.length > 12 || tags.some((tag) => typeof tag !== 'string')) {
      return res.status(400).json({ error: 'Provide up to 12 valid tags' });
    }
    const normalizedTags = [...new Set(
      tags.map((tag) => tag.trim().slice(0, 30)).filter(Boolean)
    )];
    const document = await prisma.document.update({
      where: { id: req.params.id },
      data: { tags: normalizedTags },
      select: { id: true, tags: true },
    });
    await logAction(req.user.id, req.params.id, 'update_tags');
    res.json({ document });
  } catch (err) {
    return sendError(res, 500, 'Failed to update tags', err);
  }
});

// PATCH /documents/:id — rename
router.patch('/:id', requireRole('editor'), async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'Name required' });
    }

    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data: { name: String(name).trim().slice(0, 255) },
    });

    await logAction(req.user.id, req.params.id, 'rename');
    res.json({ document: updated });
  } catch (err) {
    return sendError(res, 500, 'Rename failed', err);
  }
});

// POST /documents/:id/versions — new version
router.post('/:id/versions', requireRole('editor'), upload.single('file'), async (req, res) => {
  try {
    const validation = validateFile(req.file);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const { storageKey, size } = await uploadFile(req.file, req.params.id);
    const version = await prisma.version.create({
      data: {
        documentId: req.params.id,
        storageKey,
        size,
        uploadedBy: req.user.id,
      },
      include: { uploader: { select: { id: true, email: true } } },
    });

    await logAction(req.user.id, req.params.id, 'new_version');
    res.status(201).json({ version });
  } catch (err) {
    return sendError(res, 500, 'Version upload failed', err);
  }
});

// POST /documents/:id/versions/:vid/restore
router.post('/:id/versions/:vid/restore', requireRole('editor'), async (req, res) => {
  try {
    const version = await prisma.version.findFirst({
      where: { id: req.params.vid, documentId: req.params.id },
    });
    if (!version) {
      return res.status(404).json({ error: 'Version not found' });
    }

    // Create a new version pointing to the same storage key (no file copy)
    const restored = await prisma.version.create({
      data: {
        documentId: req.params.id,
        storageKey: version.storageKey,
        size: version.size,
        uploadedBy: req.user.id,
      },
      include: { uploader: { select: { id: true, email: true } } },
    });

    await logAction(req.user.id, req.params.id, 'restore_version');
    res.json({ version: restored });
  } catch (err) {
    return sendError(res, 500, 'Restore failed', err);
  }
});

// PUT /documents/:id/permissions — add or update permission
router.put('/:id/permissions', requireRole('owner'), async (req, res) => {
  try {
    const { email, role } = req.body;
    if (!email || !['editor', 'viewer'].includes(role)) {
      return res.status(400).json({ error: 'Valid email and role (editor|viewer) required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }

    const target = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    if (!target) {
      return res.status(404).json({ error: 'User not found. They must register first.' });
    }
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot change your own owner role' });
    }

    const permission = await prisma.permission.upsert({
      where: {
        documentId_userId: {
          documentId: req.params.id,
          userId: target.id,
        },
      },
      update: { role },
      create: {
        documentId: req.params.id,
        userId: target.id,
        role,
      },
      include: { user: { select: { id: true, email: true } } },
    });

    await logAction(req.user.id, req.params.id, `share_${role}`);
    res.json({ permission });
  } catch (err) {
    return sendError(res, 500, 'Failed to update permission', err);
  }
});

// DELETE /documents/:id/permissions
router.delete('/:id/permissions', requireRole('owner'), async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({ error: 'userId required' });
    }

    await prisma.permission.deleteMany({
      where: { documentId: req.params.id, userId },
    });

    await logAction(req.user.id, req.params.id, 'revoke_access');
    res.json({ message: 'Access removed' });
  } catch (err) {
    return sendError(res, 500, 'Failed to remove access', err);
  }
});

// POST /documents/:id/links — create share link
router.post('/:id/links', requireRole('owner'), async (req, res) => {
  try {
    const expiresInHours = Math.min(Math.max(Number(req.body.expiresInHours) || 24, 1), 168); // 1h–7d
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const link = await prisma.shareLink.create({
      data: {
        documentId: req.params.id,
        tokenHash,
        expiresAt: new Date(Date.now() + expiresInHours * 60 * 60 * 1000),
      },
    });

    await logAction(req.user.id, req.params.id, 'create_share_link');

    const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    res.status(201).json({
      link: {
        id: link.id,
        token: rawToken, // only returned once
        expiresAt: link.expiresAt,
        url: `${clientUrl}/share/${rawToken}`,
      },
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to create link', err);
  }
});

// DELETE /documents/:id/links/:linkId
router.delete('/:id/links/:linkId', requireRole('owner'), async (req, res) => {
  try {
    await prisma.shareLink.updateMany({
      where: { id: req.params.linkId, documentId: req.params.id },
      data: { revokedAt: new Date() },
    });
    await logAction(req.user.id, req.params.id, 'revoke_share_link');
    res.json({ message: 'Link revoked' });
  } catch (err) {
    return sendError(res, 500, 'Failed to revoke link', err);
  }
});

// GET /documents/:id/audit
router.get('/:id/audit', requireRole('owner'), async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const where = { documentId: req.params.id };

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { user: { select: { id: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ logs, pagination: { page, limit, total } });
  } catch (err) {
    return sendError(res, 500, 'Failed to load audit log', err);
  }
});

// DELETE /documents/:id — soft delete (trash)
router.delete('/:id', requireRole('owner'), async (req, res) => {
  try {
    await prisma.document.update({
      where: { id: req.params.id },
      data: { deletedAt: new Date() },
    });
    await logAction(req.user.id, req.params.id, 'trash');
    res.json({ message: 'Moved to trash' });
  } catch (err) {
    return sendError(res, 500, 'Delete failed', err);
  }
});

// POST /documents/:id/restore — restore from trash
// Uses requireAuth only: requireRole rejects soft-deleted documents.
router.post('/:id/restore', async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({ where: { id: req.params.id } });
    if (!doc || doc.ownerId !== req.user.id) {
      return res.status(404).json({ error: 'Document not found' });
    }
    if (!doc.deletedAt) {
      return res.status(400).json({ error: 'Document is not in trash' });
    }

    await prisma.document.update({
      where: { id: req.params.id },
      data: { deletedAt: null },
    });
    await logAction(req.user.id, req.params.id, 'restore_from_trash');
    res.json({ message: 'Restored' });
  } catch (err) {
    return sendError(res, 500, 'Restore failed', err);
  }
});

// DELETE /documents/:id/permanent — hard delete (purge from trash)
router.delete('/:id/permanent', requireAuth, async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({
      where: { id: req.params.id },
      include: { versions: { select: { storageKey: true } } },
    });
    if (!doc || doc.ownerId !== req.user.id) {
      return res.status(404).json({ error: 'Document not found' });
    }
    if (!doc.deletedAt) {
      return res.status(400).json({ error: 'Move to trash first, then permanently delete' });
    }

    const keys = [...new Set(doc.versions.map((v) => v.storageKey))];

    // Cascade deletes versions, permissions, share links, audit logs via schema
    await prisma.document.delete({ where: { id: doc.id } });

    // Best-effort storage cleanup (after DB success)
    await deleteFiles(keys);

    res.json({ message: 'Permanently deleted' });
  } catch (err) {
    return sendError(res, 500, 'Permanent delete failed', err);
  }
});

export default router;
