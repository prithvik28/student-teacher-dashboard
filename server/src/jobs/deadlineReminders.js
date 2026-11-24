import mongoose from 'mongoose';
import { sweepDeadlineReminders } from '../services/notificationService.js';

// Creates deadline reminders on a timer, so students get them even if they never open the notifications page.
// DEADLINE_SWEEP_MINUTES (default 15, 0 = off). The timer is unref()'d so it never keeps the process alive.
export function startDeadlineReminderJob({ minutes = Number(process.env.DEADLINE_SWEEP_MINUTES ?? 15), log = console } = {}) {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  let running = false;
  const run = async () => {
    if (running || mongoose.connection.readyState !== 1) return; // skip while the database is down or a sweep is still going
    running = true;
    try {
      const created = await sweepDeadlineReminders();
      if (created) log.log(`Deadline reminders created: ${created}`);
    } catch (err) {
      log.error('Deadline reminder sweep failed:', err.message);
    } finally {
      running = false;
    }
  };
  run();
  const timer = setInterval(run, minutes * 60 * 1000);
  timer.unref();
  return { stop: () => clearInterval(timer), run };
}
