import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { getSignedDownloadUrl, readLocalFile, isLocalStorage } from '../services/storage.js';
import { sanitizeFilename } from '../utils/sanitize.js';
import { sendError } from '../utils/errors.js';

const router = Router();

const shareLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests, try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

router.use(shareLimiter);

async function resolveValidLink(token) {
  if (!token || typeof token !== 'string' || token.length < 16 || token.length > 128) {
    return null;
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const link = await prisma.shareLink.findUnique({
    where: { tokenHash },
    include: {
      document: {
        include: {
          versions: { orderBy: { createdAt: 'desc' }, take: 1 },
          owner: { select: { email: true } },
        },
      },
    },
  });

  if (
    !link ||
    link.revokedAt ||
    link.expiresAt < new Date() ||
    link.document.deletedAt
  ) {
    return null;
  }
  return link;
}

// GET /share/:token — public view-only access
router.get('/:token', async (req, res) => {
  try {
    const link = await resolveValidLink(req.params.token);
    if (!link) {
      return res.status(403).json({ error: 'Link is invalid, expired, or revoked' });
    }

    const latest = link.document.versions[0];
    let downloadUrl = null;
    if (latest) {
      if (isLocalStorage()) {
        downloadUrl = `/share/${req.params.token}/download`;
      } else {
        downloadUrl = await getSignedDownloadUrl(latest.storageKey, 120);
      }
    }

    res.json({
      document: {
        id: link.document.id,
        name: link.document.name,
        ownerEmail: link.document.owner.email,
        size: latest?.size || 0,
        createdAt: link.document.createdAt,
      },
      downloadUrl,
      expiresAt: link.expiresAt,
    });
  } catch (err) {
    return sendError(res, 500, 'Failed to load shared document', err);
  }
});

// GET /share/:token/download — stream file for local storage mode
router.get('/:token/download', async (req, res) => {
  try {
    const link = await resolveValidLink(req.params.token);
    if (!link) {
      return res.status(403).json({ error: 'Link is invalid, expired, or revoked' });
    }

    const latest = link.document.versions[0];
    if (!latest) {
      return res.status(404).json({ error: 'No file available' });
    }

    if (isLocalStorage()) {
      const buffer = await readLocalFile(latest.storageKey);
      const filename = sanitizeFilename(link.document.name);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(buffer);
    }

    const url = await getSignedDownloadUrl(latest.storageKey, 60);
    return res.redirect(url);
  } catch (err) {
    return sendError(res, 500, 'Download failed', err);
  }
});

export default router;
