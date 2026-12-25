import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { sendError } from '../utils/errors.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res) => {
  try {
    const logs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { userId: req.user.id },
          { document: { ownerId: req.user.id } },
        ],
      },
      include: {
        user: { select: { id: true, email: true } },
        document: { select: { id: true, name: true, ownerId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch (err) {
    return sendError(res, 500, 'Failed to load activity', err);
  }
});

export default router;
