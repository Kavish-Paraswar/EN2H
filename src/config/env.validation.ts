import * as Joi from 'joi';

/**
 * Joi validation schema for environment variables.
 * The application will refuse to start if any required variable is missing or invalid.
 * This catches configuration errors early — fail fast, fail loud.
 */
export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().integer().min(1).max(65535).default(3000),

  // Use pattern instead of .uri() — Joi's uri() rejects some valid PostgreSQL
  // connection strings (e.g. those with ?schema=public query params on older Joi)
  DATABASE_URL: Joi.string()
    .pattern(/^postgres(?:ql)?:\/\/.+/)
    .required()
    .messages({
      'string.pattern.base':
        'DATABASE_URL must be a valid PostgreSQL connection string (postgresql://...)',
    }),

  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('15m'),

  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  BCRYPT_ROUNDS: Joi.number().integer().min(10).max(14).default(12),

  THROTTLE_TTL: Joi.number().integer().default(60000),
  THROTTLE_LIMIT: Joi.number().integer().default(60),
});
