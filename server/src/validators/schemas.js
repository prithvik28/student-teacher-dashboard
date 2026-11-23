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

// Due date/time arrives as an ISO string from the browser, e.g. "2026-11-05T18:29:00.000Z".
const isoDateTime = z.iso.datetime({ offset: true, error: 'Choose a valid due date and time.' });
const httpLink = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || /^https?:\/\/[^\s]+$/i.test(v), 'Links must start with http:// or https://');

export const createAssignmentSchema = z
  .object({
    classId: objectId,
    subjectId: objectId,
    title: z.string().trim().min(1, 'Enter a title.').max(120),
    instructions: z.string().trim().max(5000, 'Instructions are too long (5000 characters max).').default(''),
    dueAt: isoDateTime,
    publish: z.boolean().default(false),
    maxMarks: z.number().int().min(1).max(1000).optional(),
  })
  .strict();

export const updateAssignmentSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(120).optional(),
    instructions: z.string().trim().max(5000).optional(),
    dueAt: isoDateTime.optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to change.');

export const submissionSchema = z
  .object({
    note: z.string().trim().max(2000, 'Note is too long (2000 characters max).').default(''),
    link: httpLink.default(''),
  })
  .strict();

export const listAssignmentsQuerySchema = z.object({
  classId: objectId.optional(),
  subjectId: objectId.optional(),
});

export const askSchema = z
  .object({
    question: z.string().trim().min(5, 'Please type a longer question (at least 5 characters).').max(1000, 'Questions can be up to 1000 characters.'),
    subjectId: objectId.optional(),
    tutorMode: z.enum(['general', 'personal']).default('general'),
  })
  .strict();

// ---- Milestone 8a ----
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date (YYYY-MM-DD).');

export const attendanceQuerySchema = z.object({ date: day.optional() });

// Student's own date-wise history: optional subject, month (YYYY-MM) or single day filters.
export const attendanceHistoryQuerySchema = z
  .object({
    subjectId: objectId.optional(),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use a valid month (YYYY-MM).').optional(),
    date: day.optional(),
  })
  .strict();

export const saveAttendanceSchema = z
  .object({
    date: day,
    entries: z
      .array(z.object({ studentId: objectId, status: z.enum(['present', 'absent', 'late'], { error: 'Status must be present, absent or late.' }) }).strict())
      .min(1, 'Nothing to save.')
      .max(200),
  })
  .strict();

export const atRiskQuerySchema = z.object({
  classId: objectId.optional(),
  subjectId: objectId.optional(),
});

// ---- Passwords and admin (M8b) ----
const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(200, 'Use at most 200 characters.')
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), 'Use at least one letter and one number.');

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(200),
    newPassword,
  })
  .strict();

export const adminListStudentsQuerySchema = z.object({
  classId: objectId.optional(),
  status: z.enum(['active', 'disabled']).optional(),
  q: z.string().trim().max(100).optional(),
});

export const adminCreateStudentSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the full name.').max(100),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.')),
    rollNumber: z.string().trim().toUpperCase().min(1, 'Enter a roll number.').max(30).regex(/^[A-Z0-9-]+$/, 'Use only letters, numbers and dashes.'),
    classId: objectId,
  })
  .strict();

export const adminStatusSchema = z.object({ status: z.enum(['active', 'disabled'], { error: 'Choose active or disabled.' }) }).strict();

// ---- M9: notifications, announcements, remedial learning, study planner, profile, evaluation ----
export const notificationListQuerySchema = z.object({
  unread: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createAnnouncementSchema = z
  .object({
    classId: objectId,
    subjectId: objectId,
    title: z.string().trim().min(3, 'Enter a title (3+ characters).').max(120),
    body: z.string().trim().max(3000, 'Message is too long (3000 characters max).').default(''),
  })
  .strict();

export const classSubjectQuerySchema = z.object({ classId: objectId, subjectId: objectId });

export const assignRemedialSchema = z
  .object({
    classId: objectId,
    subjectId: objectId,
    topicId: objectId,
    studentIds: z.array(objectId).min(1, 'Choose at least one student.').max(200),
    title: z.string().trim().min(3, 'Enter a title.').max(120),
    instructions: z.string().trim().max(5000).default(''),
    dueAt: z.iso.datetime({ offset: true, error: 'Choose a valid due date.' }),
    maxMarks: z.number().int().min(1).max(1000).optional(),
  })
  .strict();

const planDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date (YYYY-MM-DD).');
export const studyTaskQuerySchema = z.object({ from: planDay.optional(), to: planDay.optional() });
export const createStudyTaskSchema = z
  .object({
    title: z.string().trim().min(2, 'Enter what you will study.').max(140),
    subjectName: z.string().trim().max(80).default(''),
    day: planDay,
    minutes: z.number().int().min(5, 'At least 5 minutes.').max(600).default(30),
    kind: z.enum(['study', 'revision', 'practice', 'exam_prep']).default('study'),
  })
  .strict();
export const updateStudyTaskSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    day: planDay.optional(),
    minutes: z.number().int().min(5).max(600).optional(),
    done: z.boolean().optional(),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    phone: z.string().trim().max(20).regex(/^[+\d\s-]*$/, 'Use digits, spaces, + or - only.').optional(),
    bio: z.string().trim().max(300, 'Keep it under 300 characters.').optional(),
    preferences: z
      .object({
        notifyAssignments: z.boolean().optional(),
        notifyDeadlines: z.boolean().optional(),
        notifyMarks: z.boolean().optional(),
        notifyAnnouncements: z.boolean().optional(),
        dailyStudyMinutes: z.number().int().min(10).max(600).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export const evaluateSubmissionSchema = z
  .object({
    marks: z.number().finite().min(0, 'Marks cannot be negative.').max(1000).nullable().optional(),
    feedback: z.string().trim().max(2000, 'Feedback is too long (2000 characters max).').default(''),
  })
  .strict();
export const submissionParamsSchema = z.object({ id: objectId, studentId: objectId });
