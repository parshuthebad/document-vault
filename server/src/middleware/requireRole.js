import { prisma } from '../lib/prisma.js';

/**
 * requireRole('viewer' | 'editor' | 'owner')
 * Returns 404 (not 403) when the user has no access, to avoid leaking existence.
 */
export function requireRole(minRole) {
  return async (req, res, next) => {
    try {
      const documentId = req.params.id || req.params.documentId;
      if (!documentId) {
        return res.status(400).json({ error: 'Document ID required' });
      }

      const document = await prisma.document.findUnique({
        where: { id: documentId },
        include: {
          permissions: {
            where: { userId: req.user.id },
          },
        },
      });

      if (!document || document.deletedAt) {
        return res.status(404).json({ error: 'Document not found' });
      }

      const isOwner = document.ownerId === req.user.id;
      const permission = document.permissions[0];
      const role = isOwner ? 'owner' : permission?.role;

      if (!role) {
        return res.status(404).json({ error: 'Document not found' });
      }

      const rank = { viewer: 1, editor: 2, owner: 3 };
      if ((rank[role] || 0) < (rank[minRole] || 99)) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      req.document = document;
      req.userRole = role;
      next();
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Server error' });
    }
  };
}
