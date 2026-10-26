import { z } from 'zod';

// zod describes what valid input looks like. Anything else is rejected with 400.
// .strict() rejects unexpected extra fields.
export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.')),
    password: z.string().min(1, 'Enter your password.').max(200),
  })
  .strict();

// MongoDB ids are 24 hexadecimal characters.
export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.'),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
