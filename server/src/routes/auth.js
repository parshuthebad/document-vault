import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { isValidEmail } from '../utils/sanitize.js';
import { sendError } from '../utils/errors.js';
import { sendPasswordResetEmail } from '../services/email.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many attempts, try again later' },
  standardHeaders: true,
  legacyHeaders: false,
});

function setTokenCookie(res, userId) {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET is not configured properly');
  }
  const token = jwt.sign({ userId }, secret, { expiresIn: '7d' });
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('token', token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

function clearTokenCookie(res) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie('token', {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  });
}

// POST /auth/register
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Invalid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: 'Password too long' });
    }

    const normalized = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: normalized } });
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: { email: normalized, passwordHash },
      select: { id: true, email: true },
    });

    setTokenCookie(res, user.id);
    res.status(201).json({ user });
  } catch (err) {
    return sendError(res, 500, 'Registration failed', err);
  }
});

// POST /auth/login
router.post('/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });
    // Constant-time style: always compare if possible
    if (!user) {
      await bcrypt.compare(password, '$2b$12$invalidhashinvalidhashinvalidha');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    setTokenCookie(res, user.id);
    res.json({ user: { id: user.id, email: user.email } });
  } catch (err) {
    return sendError(res, 500, 'Login failed', err);
  }
});

// POST /auth/logout
router.post('/logout', requireAuth, (req, res) => {
  clearTokenCookie(res);
  res.json({ message: 'Logged out' });
});

// GET /auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// POST /auth/forgot
router.post('/forgot', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email required' });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    // Always return success to avoid email enumeration
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      await prisma.resetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
        },
      });

      try {
        await sendPasswordResetEmail(user.email, rawToken);
      } catch (err) {
        console.error('Password reset email delivery failed', {
          code: err?.code,
          responseCode: err?.responseCode,
        });
        if (process.env.NODE_ENV !== 'production') {
          const resetUrl = new URL('/reset', process.env.CLIENT_URL || 'http://localhost:5173');
          resetUrl.searchParams.set('token', rawToken);
          console.info(`[password reset] Brevo delivery failed; development link: ${resetUrl}`);
          return res.status(503).json({
            error: 'Brevo could not send the reset email. Check BREVO_API_KEY and verify the sender address. For local development, use the reset link printed in the backend terminal.',
          });
        }
        await prisma.resetToken.update({
          where: { tokenHash },
          data: { usedAt: new Date() },
        });
        return res.status(503).json({
          error: 'Password reset email could not be sent. Check the Brevo API key and verified sender address.',
        });
      }
    }

    res.json({ message: 'If the email exists, a reset link has been sent' });
  } catch (err) {
    return sendError(res, 500, 'Request failed', err);
  }
});

// POST /auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, password } = req.body;
    if (!currentPassword || !password) {
      return res.status(400).json({ error: 'Current and new passwords are required' });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'New password must be between 8 and 128 characters' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      prisma.resetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);
    res.json({ message: 'Password updated' });
  } catch (err) {
    return sendError(res, 500, 'Password update failed', err);
  }
});

// POST /auth/reset
router.post('/reset', authLimiter, async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return res.status(400).json({ error: 'Token and password required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (password.length > 128) {
      return res.status(400).json({ error: 'Password too long' });
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const resetToken = await prisma.resetToken.findUnique({
      where: { tokenHash },
    });

    if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
      return res.status(400).json({ error: 'Invalid or expired token' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const now = new Date();
    const updated = await prisma.$transaction(async (transaction) => {
      const claimedToken = await transaction.resetToken.updateMany({
        where: {
          id: resetToken.id,
          userId: resetToken.userId,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });
      if (claimedToken.count !== 1) return false;

      await transaction.resetToken.updateMany({
        where: { userId: resetToken.userId, usedAt: null },
        data: { usedAt: now },
      });
      await transaction.user.update({
        where: { id: resetToken.userId },
        data: { passwordHash },
      });
      return true;
    });
    if (!updated) {
      return res.status(400).json({ error: 'Invalid or expired token' });
    }

    res.json({ message: 'Password updated' });
  } catch (err) {
    return sendError(res, 500, 'Reset failed', err);
  }
});

export default router;
