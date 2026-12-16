import { AppError } from './errors.js';

/** Validates one part of the request with a Zod schema, or throws a 400. */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      return next(
        new AppError('VALIDATION_FAILED', `Invalid request ${source}`, 400, {
          issues: result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        }),
      );
    }

    // Query objects are getter-only in Express 5, so stash the clean copy.
    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }
    return next();
  };
}
