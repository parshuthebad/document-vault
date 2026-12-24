import { prisma } from '../lib/prisma.js';

export async function logAction(userId, documentId, action) {
  try {
    await prisma.auditLog.create({
      data: {
        userId,
        documentId,
        action,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
}
