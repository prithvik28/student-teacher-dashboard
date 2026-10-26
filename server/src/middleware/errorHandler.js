// 404 for unknown API routes
export function notFound(req, res) {
  res.status(404).json({ success: false, error: { message: 'Route not found' } });
}

// Central error handler: Express calls this when any route throws or calls next(err).
// The four parameters (err, req, res, next) are how Express recognises an error handler.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message;

  if (err.type === 'entity.parse.failed') message = 'The request body is not valid JSON.';
  if (err.type === 'entity.too.large') message = 'The request is too large.';
  if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid value.';
  }
  if (err.code === 11000) {
    status = 409;
    message = 'This record already exists.';
  }

  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}: ${err.message}`); // never log bodies or secrets

  const body = { success: false, error: { message: status >= 500 ? 'Something went wrong on the server' : message } };
  if (status < 500 && err.details) body.error.fields = err.details;
  res.status(status).json(body);
}
