// The menu for each role, kept in ONE place.
// The sidebar, page titles and tests all read from this list.
// NOTE: hiding a menu item is NOT security. Real permission checks happen on the server (Milestone 3).
export const NAVIGATION = {
  student: [
    { path: '/student/dashboard', label: 'Dashboard' },
    { path: '/student/marks', label: 'My marks' },
    { path: '/student/assignments', label: 'Assignments' },
    { path: '/student/attendance', label: 'Attendance' },
    { path: '/student/study-plan', label: 'Study plan' },
    { path: '/student/assistant', label: 'AI doubt assistant' },
  ],
  teacher: [
    { path: '/teacher/dashboard', label: 'Dashboard' },
    { path: '/teacher/marks', label: 'Enter marks' },
    { path: '/teacher/analytics', label: 'Class analytics' },
    { path: '/teacher/assignments', label: 'Assignments' },
    { path: '/teacher/attendance', label: 'Attendance' },
    { path: '/teacher/at-risk', label: 'At-risk students' },
  ],
};

export const ROLE_LABELS = { student: 'Student', teacher: 'Teacher' };
