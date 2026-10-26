import { httpError } from '../utils/httpError.js';

// validate(schema, 'body' | 'params' | 'query') checks one part of the request.
// Valid data is stored in req.valid[part] so controllers only ever use checked values.
export function validate(schema, part = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || part;
        if (!fields[key]) fields[key] = issue.message;
      }
      return next(httpError(400, 'Some information is missing or invalid.', fields));
    }
    req.valid = { ...(req.valid || {}), [part]: result.data };
    next();
  };
}
