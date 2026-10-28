// Works out what a student's situation is for one assignment. Pure function: easy to test.
//   submitted       - handed in on time
//   submitted_late  - handed in after the deadline
//   pending         - not handed in, deadline not passed, still open
//   missed          - not handed in and the deadline passed (or the teacher closed it)
export function studentStatus(assignment, submission, now = new Date()) {
  if (submission) return new Date(submission.submittedAt) > new Date(assignment.dueAt) ? 'submitted_late' : 'submitted';
  if (assignment.status === 'closed' || new Date(assignment.dueAt) < now) return 'missed';
  return 'pending';
}
