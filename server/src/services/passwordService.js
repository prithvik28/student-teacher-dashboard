import crypto from 'node:crypto';

// Characters that are hard to confuse when read aloud or copied by hand (no 0/O, 1/l/I).
const LOWER = 'abcdefghjkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';
const SPECIAL = '#$%@!*?+=';
const ALL = LOWER + UPPER + DIGITS + SPECIAL;

// A random initial password like "K7#mP9$vR2@qTw" (14 characters, crypto-random).
// Always has at least one lowercase, uppercase, digit and special character.
// Nothing about the person (name, ID, roll number) goes into it.
export function generateInitialPassword(length = 14) {
  const pick = (set) => set[crypto.randomInt(set.length)];
  const chars = [pick(LOWER), pick(UPPER), pick(DIGITS), pick(SPECIAL)];
  while (chars.length < length) chars.push(pick(ALL));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1); // Fisher–Yates shuffle, so the guaranteed characters are not always first
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

// Old name, kept so existing imports keep working.
export const generateTempPassword = generateInitialPassword;
