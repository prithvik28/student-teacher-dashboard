import crypto from 'node:crypto';

// Letters and digits that are hard to confuse when read aloud or copied by hand (no 0/O, 1/l/I).
const LETTERS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
const DIGITS = '23456789';

// A random one-time password like "Kp7m-x3Qa-R8tn". Used for new accounts and resets.
// The user is forced to replace it at their next sign-in, so it only needs to survive one use.
export function generateTempPassword() {
  const all = LETTERS + DIGITS;
  const pick = (set) => set[crypto.randomInt(set.length)];
  let chars;
  do {
    chars = Array.from({ length: 12 }, () => pick(all));
  } while (!chars.some((c) => DIGITS.includes(c)) || !chars.some((c) => LETTERS.includes(c)));
  const s = chars.join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
}
