// Create an error with an HTTP status, e.g. throw httpError(403, 'Not allowed').
// The central error handler turns it into a JSON response.
export function httpError(status, message, details) {
  const err = new Error(message);
  err.status = status;
  if (details) err.details = details;
  return err;
}
