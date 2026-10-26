// 404 for unknown API routes
export function notFound(req, res) {
  res.status(404).json({ success: false, error: { message: 'Route not found' } });
}

// Central error handler: Express calls this when any route throws or calls next(err).
// The four parameters (err, req, res, next) are how Express recognises an error handler.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) console.error(err.message); // log the message only, never secrets or bodies
  res.status(status).json({
    success: false,
    error: { message: status >= 500 ? 'Something went wrong on the server' : err.message },
  });
}
