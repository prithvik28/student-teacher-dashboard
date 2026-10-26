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

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id.');
const marks = z.number({ error: 'Marks must be a number.' }).finite().min(0, 'Marks cannot be negative.').max(1000);

export const createAssessmentSchema = z
  .object({
    classId: objectId,
    subjectId: objectId,
    title: z.string().trim().min(1, 'Enter a title.').max(120),
    type: z.enum(['quiz', 'unit_test', 'midterm', 'final', 'practical', 'other'], { error: 'Choose a type.' }),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date.'),
    topics: z
      .array(z.object({ topicId: objectId, maxMarks: z.number().int('Max marks must be a whole number.').min(1, 'Max marks must be at least 1.').max(1000) }).strict())
      .min(1, 'Choose at least one topic.')
      .max(30),
  })
  .strict();

export const saveResultsSchema = z
  .object({
    results: z
      .array(
        z
          .object({
            studentId: objectId,
            absent: z.boolean().default(false),
            topicScores: z.array(z.object({ topicId: objectId, obtained: marks }).strict()).max(30).default([]),
          })
          .strict(),
      )
      .min(1, 'Nothing to save.')
      .max(200),
  })
  .strict();

export const listAssessmentsQuerySchema = z.object({
  classId: objectId.optional(),
  subjectId: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const classSubjectParamsSchema = z.object({ classId: objectId, subjectId: objectId });
