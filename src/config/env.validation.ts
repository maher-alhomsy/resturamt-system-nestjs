import * as joi from 'joi';

export const envValidationSchema = joi.object({
  DATABASE_URL: joi.string().required(),
  JWT_SECRET: joi.string().min(16).required(),
  PORT: joi.number().default(3000),
  NODE_ENV: joi
    .string()
    .valid('development', 'production', 'test')
    .default('development'),
});
