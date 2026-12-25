import { isValidEmail } from '../utils/sanitize.js';

function getSender() {
  const configuredSender = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_FROM || '').trim();
  const match = configuredSender.match(/^(.*?)\s*<([^<>]+)>$/);
  const email = (match?.[2] || configuredSender).trim();
  const name =
    process.env.BREVO_SENDER_NAME?.trim() ||
    match?.[1]?.replace(/^["']|["']$/g, '').trim() ||
    'Document Vault';

  if (!isValidEmail(email)) {
    throw new Error('BREVO_SENDER_EMAIL must be a valid verified sender address');
  }

  return { name, email };
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export async function sendPasswordResetEmail(email, token) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  if (!apiKey) {
    const error = new Error('BREVO_API_KEY is not configured');
    error.code = 'EBREVO_NOT_CONFIGURED';
    throw error;
  }

  const resetUrl = new URL('/reset', process.env.CLIENT_URL || 'http://localhost:5173');
  resetUrl.searchParams.set('token', token);
  const body = JSON.stringify({
    sender: getSender(),
    to: [{ email }],
    subject: 'Reset your Document Vault password',
    textContent: `Use this link to set a new Document Vault password. It expires in one hour:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    htmlContent: `<p>Use this link to set a new Document Vault password. It expires in one hour.</p><p><a href="${escapeHtml(resetUrl.toString())}">Reset your password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });

  let response;
  try {
    response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body,
    });
  } catch {
    const error = new Error('Could not reach Brevo transactional email API');
    error.code = 'EBREVO_NETWORK';
    throw error;
  }

  if (!response.ok) {
    const error = new Error('Brevo transactional email API rejected the request');
    error.code = 'EBREVO_API';
    error.responseCode = response.status;
    throw error;
  }
}
