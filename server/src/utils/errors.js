/**
 * Safe error response helper.
 * Never leaks internal details in production.
 */
export function sendError(res, status, publicMessage, err) {
  if (err) {
    console.error(err);
  }
  if (
    err?.name === 'PrismaClientInitializationError' ||
    ['P1000', 'P1001'].includes(err?.errorCode)
  ) {
    return res.status(503).json({
      error: 'Database unavailable. Check the server database connection and try again.',
    });
  }
  const message =
    process.env.NODE_ENV === 'production'
      ? publicMessage
      : err?.message || publicMessage;
  return res.status(status).json({ error: message });
}

/** Create an error with an HTTP status for the global error handler. */
export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}
