import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sendPasswordResetEmail } from './email.js';

const envKeys = [
  'BREVO_API_KEY',
  'BREVO_SENDER_EMAIL',
  'BREVO_SENDER_NAME',
  'CLIENT_URL',
];

function setTestEnvironment() {
  const previous = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));
  process.env.BREVO_API_KEY = 'test-api-key';
  process.env.BREVO_SENDER_EMAIL = 'Document Vault <sender@example.test>';
  delete process.env.BREVO_SENDER_NAME;
  process.env.CLIENT_URL = 'http://localhost:5173';

  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test('sends password resets through Brevo transactional email API', async (t) => {
  const restoreEnvironment = setTestEnvironment();
  const originalFetch = globalThis.fetch;
  let request;
  t.after(() => {
    restoreEnvironment();
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return { ok: true, status: 201 };
  };

  await sendPasswordResetEmail('recipient@example.test', 'reset-token');

  assert.equal(request.url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(request.options.method, 'POST');
  assert.equal(request.options.headers['api-key'], 'test-api-key');
  assert.deepEqual(JSON.parse(request.options.body).sender, {
    name: 'Document Vault',
    email: 'sender@example.test',
  });
  assert.deepEqual(JSON.parse(request.options.body).to, [
    { email: 'recipient@example.test' },
  ]);
  assert.match(JSON.parse(request.options.body).textContent, /reset-token/);
});

test('reports Brevo API failures without including response content', async (t) => {
  const restoreEnvironment = setTestEnvironment();
  const originalFetch = globalThis.fetch;
  t.after(() => {
    restoreEnvironment();
    globalThis.fetch = originalFetch;
  });
  globalThis.fetch = async () => ({ ok: false, status: 401 });

  await assert.rejects(
    sendPasswordResetEmail('recipient@example.test', 'reset-token'),
    (error) => {
      assert.equal(error.code, 'EBREVO_API');
      assert.equal(error.responseCode, 401);
      assert.equal(error.message, 'Brevo transactional email API rejected the request');
      return true;
    }
  );
});

test('requires a Brevo API key before making a request', async (t) => {
  const restoreEnvironment = setTestEnvironment();
  const originalFetch = globalThis.fetch;
  t.after(() => {
    restoreEnvironment();
    globalThis.fetch = originalFetch;
  });
  delete process.env.BREVO_API_KEY;
  globalThis.fetch = async () => {
    throw new Error('fetch should not be called without an API key');
  };

  await assert.rejects(
    sendPasswordResetEmail('recipient@example.test', 'reset-token'),
    (error) => {
      assert.equal(error.code, 'EBREVO_NOT_CONFIGURED');
      return true;
    }
  );
});
