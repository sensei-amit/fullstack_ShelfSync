import { AppError } from './errorMiddleware.js';

export const validate = (schemas) => (req, _res, next) => {
  try {
    for (const target of ['params', 'query', 'body']) {
      if (!schemas[target]) continue;
      const result = schemas[target].safeParse(req[target]);
      if (!result.success) {
        const formatted = result.error.errors.map((e) => ({
          field: e.path.join('.') || target,
          message: e.message,
        }));
        return next(new AppError(formatted[0]?.message || 'Validation failed', 400, formatted));
      }
      req[target] = result.data;
    }
    return next();
  } catch (err) {
    return next(err);
  }
};
