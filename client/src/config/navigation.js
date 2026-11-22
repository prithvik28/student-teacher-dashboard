// The menu for each role, kept in ONE place.
// The sidebar, page titles and tests all read from this list.
// NOTE: hiding a menu item is NOT security. Real permission checks happen on the server.
export const NAVIGATION = {
  student: [
    { path: '/student/dashboard', label: 'Dashboard', icon: 'home' },
    { path: '/student/marks', label: 'My marks', icon: 'chart' },
    { path: '/student/assignments', label: 'Assignments', icon: 'clipboard' },
    { path: '/student/remedial', label: 'Remedial learning', icon: 'lifebuoy' },
    { path: '/student/study-plan', label: 'Study planner', icon: 'target' },
    { path: '/student/assistant', label: 'AI tutor', icon: 'sparkles' },
    { path: '/student/attendance', label: 'Attendance', icon: 'calendar' },
    { path: '/student/announcements', label: 'Announcements', icon: 'megaphone' },
    { path: '/student/notifications', label: 'Notifications', icon: 'bell' },
    { path: '/student/profile', label: 'Profile & settings', icon: 'settings' },
  ],
  teacher: [
    { path: '/teacher/dashboard', label: 'Dashboard', icon: 'home' },
    { path: '/teacher/marks', label: 'Enter marks', icon: 'edit' },
    { path: '/teacher/analytics', label: 'Class analytics', icon: 'chart' },
    { path: '/teacher/assignments', label: 'Assignments', icon: 'clipboard' },
    { path: '/teacher/remedial', label: 'Remedial learning', icon: 'lifebuoy' },
    { path: '/teacher/at-risk', label: 'Students needing support', icon: 'users' },
    { path: '/teacher/attendance', label: 'Attendance', icon: 'calendar' },
    { path: '/teacher/announcements', label: 'Announcements', icon: 'megaphone' },
    { path: '/teacher/notifications', label: 'Notifications', icon: 'bell' },
    { path: '/teacher/profile', label: 'Profile & settings', icon: 'settings' },
  ],
  admin: [
    { path: '/admin/students', label: 'Manage students', icon: 'users' },
    { path: '/admin/profile', label: 'Profile & settings', icon: 'settings' },
  ],
};

export const ROLE_LABELS = { student: 'Student', teacher: 'Teacher', admin: 'Admin' };
