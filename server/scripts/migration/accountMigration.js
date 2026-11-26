// One-time migration of student and teacher login IDs and passwords (2026-11).
//   Students: firstname+lastname+studentID@bmspc.ac.in, studentID global and sequential
//             (section order A..F, then roll-number order inside each section).
//   Teachers: firstname+lastname@bmspc.ac.in (+2, +3 ... only for a name already taken).
//   Every student and teacher gets its own random password. The ADMIN is never touched.
//
// Safety design:
//   * buildPlan() is PURE: same database snapshot in -> same mapping out (resumable / repeatable).
//   * backup() copies every collection to bk_<tag>_<name> and checks each copy with a SHA-256.
//   * apply() runs in ONE transaction and refuses to start unless the backup is verified and the
//     accounts in the database are exactly the accounts in the plan. Re-running it is harmless.
//   * verify() compares the result with the backup.
// All database work uses the native driver (mongoose's sanitizeFilter would strip $in etc.).
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import { nameParts, studentEmail, teacherEmailCandidate, LOGIN_DOMAIN } from '../../src/services/accountIdentity.js';

const { EJSON, ObjectId } = mongoose.mongo.BSON;
const BACKUP_PREFIX = 'bk_';

const naturalCompare = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
const idStr = (v) => String(v);
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// "2nd Year – Section C" -> "C". Returns null when a name has no clear section letter.
export function sectionKey(className) {
  const m = /section\s*([A-Z])\s*$/i.exec(String(className || '').trim());
  return m ? m[1].toUpperCase() : null;
}

// ---------- Planning (pure) ----------
// snapshot = { users: [...], classes: [...], enrollments: [...] } as plain objects (ids may be ObjectIds or strings)
export function buildPlan(snapshot) {
  const issues = [];
  const users = snapshot.users.map((u) => ({ ...u, _id: idStr(u._id) }));
  const students = users.filter((u) => u.role === 'student');
  const teachers = users.filter((u) => u.role === 'teacher');

  const classById = new Map(snapshot.classes.map((c) => [idStr(c._id), c]));
  const sectionOf = new Map();
  for (const e of snapshot.enrollments) {
    const sid = idStr(e.student);
    if (sectionOf.has(sid)) issues.push(`Student ${sid} is enrolled in more than one section.`);
    sectionOf.set(sid, idStr(e.class));
  }

  // The sections students are in, in a reliable order (by their section letter).
  const sectionIds = [...new Set(students.map((s) => sectionOf.get(s._id)).filter(Boolean))];
  const sections = sectionIds.map((id) => ({ id, name: classById.get(id)?.name, key: sectionKey(classById.get(id)?.name) }));
  if (sections.length !== 6) issues.push(`Expected 6 sections with students, found ${sections.length}.`);
  if (sections.some((s) => !s.key)) issues.push(`Section order is ambiguous: ${sections.filter((s) => !s.key).map((s) => s.name).join(', ')}.`);
  if (new Set(sections.map((s) => s.key)).size !== sections.length) issues.push('Two sections share the same section letter.');
  sections.sort((a, b) => naturalCompare(a.key, b.key));

  for (const s of students) {
    if (!sectionOf.get(s._id)) issues.push(`Student ${s._id} (${s.email}) has no section.`);
    if (!s.rollNumber) issues.push(`Student ${s._id} (${s.email}) has no roll number.`);
  }
  for (const u of [...students, ...teachers]) {
    if (!u.name || !nameParts(u.name)) issues.push(`${u.role} ${u._id} (${u.email}) has no usable name.`);
  }

  // ---- Students: keep any ID already given (re-run), number the rest in section/roll order.
  const rows = [];
  const usedIds = new Set(students.filter((s) => Number.isInteger(s.studentId)).map((s) => s.studentId));
  let next = Math.max(0, ...usedIds) + 1;
  for (const sec of sections) {
    const inSec = students.filter((s) => sectionOf.get(s._id) === sec.id).sort((a, b) => naturalCompare(a.rollNumber, b.rollNumber) || naturalCompare(a._id, b._id));
    const rolls = inSec.map((s) => String(s.rollNumber || '').toUpperCase());
    if (new Set(rolls).size !== rolls.length) issues.push(`Section ${sec.key} has duplicate roll numbers.`);
    for (const s of inSec) {
      const sid = Number.isInteger(s.studentId) ? s.studentId : next++;
      let newEmail = null;
      try { newEmail = studentEmail(s.name, sid); } catch { /* reported above */ }
      rows.push({ id: s._id, role: 'student', name: s.name, oldEmail: s.email, newEmail, studentId: sid, section: sec.key, sectionName: sec.name, rollNumber: s.rollNumber, status: s.status || 'active' });
    }
  }

  // ---- Teachers: oldest account first gets the plain name, later ones get 2, 3 ...
  // A teacher already on the new format keeps their login ID.
  const taken = new Set(users.map((u) => String(u.email).toLowerCase()));
  const teacherOrder = [...teachers].sort((a, b) => naturalCompare(new Date(a.createdAt || 0).toISOString(), new Date(b.createdAt || 0).toISOString()) || naturalCompare(a._id, b._id));
  for (const t of teacherOrder) {
    let newEmail = null;
    if (String(t.email).endsWith(`@${LOGIN_DOMAIN}`)) {
      newEmail = t.email;
    } else if (nameParts(t.name)) {
      for (let n = 1; n < 1000; n++) {
        const candidate = teacherEmailCandidate(t.name, n);
        if (!taken.has(candidate)) { newEmail = candidate; break; }
      }
      taken.add(newEmail);
    }
    rows.push({ id: t._id, role: 'teacher', name: t.name, oldEmail: t.email, newEmail, status: t.status || 'active' });
  }

  // ---- Checks on the result
  const emails = rows.map((r) => r.newEmail);
  if (emails.some((e) => !e)) issues.push('Some accounts have no new login ID.');
  if (new Set(emails).size !== emails.length) issues.push('Duplicate new login IDs in the plan.');
  const otherEmails = new Set(users.filter((u) => u.role !== 'student' && u.role !== 'teacher').map((u) => u.email));
  if (emails.some((e) => otherEmails.has(e))) issues.push('A new login ID clashes with an admin account.');
  const ids = rows.filter((r) => r.role === 'student').map((r) => r.studentId);
  if (new Set(ids).size !== ids.length) issues.push('Duplicate student IDs in the plan.');
  if (rows.length !== students.length + teachers.length) issues.push('Not every student and teacher is in the plan.');

  const sectionCounts = Object.fromEntries(sections.map((s) => [s.key, rows.filter((r) => r.section === s.key).length]));
  return { rows, issues, sections: sections.map((s) => ({ key: s.key, name: s.name, id: s.id, students: sectionCounts[s.key] })), counts: { students: students.length, teachers: teachers.length, admins: users.length - students.length - teachers.length } };
}

// ---------- Database helpers ----------
const SNAPSHOT_USER_FIELDS = { passwordHash: 0 };

export async function readSnapshot(db) {
  const [users, classes, enrollments] = await Promise.all([
    db.collection('users').find({}, { projection: SNAPSHOT_USER_FIELDS }).toArray(),
    db.collection('classes').find({}).toArray(),
    db.collection('enrollments').find({}).toArray(),
  ]);
  return { users, classes, enrollments };
}

async function collectionDigest(coll) {
  const hash = crypto.createHash('sha256');
  let count = 0;
  for await (const doc of coll.find({}).sort({ _id: 1 })) {
    hash.update(EJSON.stringify(doc, { relaxed: false }));
    hash.update('\n');
    count++;
  }
  return { count, sha256: hash.digest('hex') };
}

async function sourceCollectionNames(db) {
  const all = await db.listCollections({}, { nameOnly: true }).toArray();
  return all.map((c) => c.name).filter((n) => !n.startsWith(BACKUP_PREFIX) && !n.startsWith('system.')).sort();
}

// Copies every collection to bk_<tag>_<name> and records a verified manifest in bk_<tag>__manifest.
// Re-running with the same tag keeps an existing verified backup (never overwrites it).
export async function backup(db, tag, log = () => {}) {
  if (!/^[0-9a-z]{4,20}$/.test(tag)) throw new Error('Backup tag must be 4-20 lowercase letters/digits.');
  const manifestName = `${BACKUP_PREFIX}${tag}__manifest`;
  const existing = await db.collection(manifestName).findOne({ _id: 'manifest' });
  if (existing?.verified) {
    log(`backup ${tag} already exists and is verified; keeping it`);
    return existing;
  }
  const names = await sourceCollectionNames(db);
  const entries = [];
  for (const name of names) {
    const target = `${BACKUP_PREFIX}${tag}_${name}`;
    const t = db.collection(target);
    if ((await t.estimatedDocumentCount()) > 0) await t.deleteMany({}); // only ever a bk_ collection of this unfinished tag
    let batch = [];
    for await (const doc of db.collection(name).find({}).sort({ _id: 1 })) {
      batch.push(doc);
      if (batch.length === 500) { await t.insertMany(batch, { ordered: true }); batch = []; }
    }
    if (batch.length) await t.insertMany(batch, { ordered: true });
    const src = await collectionDigest(db.collection(name));
    const copy = await collectionDigest(t);
    const ok = src.count === copy.count && src.sha256 === copy.sha256;
    entries.push({ name, target, count: src.count, sha256: src.sha256, ok });
    log(`backup ${name}: ${src.count} docs, copy ${ok ? 'VERIFIED' : 'MISMATCH'}`);
    if (!ok) throw new Error(`Backup copy of ${name} does not match the source.`);
  }
  const manifest = { _id: 'manifest', tag, createdAt: new Date(), collections: entries, verified: true };
  await db.collection(manifestName).replaceOne({ _id: 'manifest' }, manifest, { upsert: true });
  return manifest;
}

export async function loadManifest(db, tag) {
  return db.collection(`${BACKUP_PREFIX}${tag}__manifest`).findOne({ _id: 'manifest' });
}

// Applies a plan whose rows carry { id, role, oldEmail, newEmail, studentId?, passwordHash }.
export async function apply(db, client, plan, { tag, log = () => {} }) {
  const manifest = await loadManifest(db, tag);
  if (!manifest?.verified) throw new Error(`No verified backup "${tag}". Run the backup first.`);

  const users = db.collection('users');
  const current = await users.find({ role: { $in: ['student', 'teacher'] } }, { projection: { email: 1, role: 1, passwordHash: 1, studentId: 1 } }).toArray();
  const byId = new Map(current.map((u) => [idStr(u._id), u]));
  const planIds = new Set(plan.rows.map((r) => r.id));
  if (current.length !== plan.rows.length || current.some((u) => !planIds.has(idStr(u._id)))) {
    throw new Error(`Accounts changed since the plan was made (database ${current.length}, plan ${plan.rows.length}). Nothing was changed.`);
  }
  for (const r of plan.rows) {
    const u = byId.get(r.id);
    if (u.role !== r.role) throw new Error(`Role mismatch for ${r.id}. Nothing was changed.`);
    if (u.email !== r.oldEmail && u.email !== r.newEmail) throw new Error(`Login ID of ${r.id} changed since the plan was made. Nothing was changed.`);
    if (!/^\$2[aby]\$\d\d\$/.test(r.passwordHash || '')) throw new Error(`Plan row ${r.id} has no bcrypt hash. Nothing was changed.`);
  }
  const hashes = plan.rows.map((r) => r.passwordHash);
  if (new Set(hashes).size !== hashes.length) throw new Error('Plan has repeated password hashes.');

  await users.createIndex({ studentId: 1 }, { unique: true, partialFilterExpression: { studentId: { $type: 'number' } }, name: 'studentId_1' });

  const now = new Date(Math.floor(Date.now() / 1000) * 1000);
  let changed = 0;
  let already = 0;
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      changed = 0;
      already = 0;
      for (const r of plan.rows) {
        const u = byId.get(r.id);
        const done = u.email === r.newEmail && u.passwordHash === r.passwordHash && (r.role !== 'student' || u.studentId === r.studentId);
        if (done) { already++; continue; }
        const set = { email: r.newEmail, passwordHash: r.passwordHash, mustChangePassword: false, passwordChangedAt: now, updatedAt: now };
        if (r.role === 'student') set.studentId = r.studentId;
        const res = await users.updateOne({ _id: new ObjectId(r.id), role: r.role, email: { $in: [r.oldEmail, r.newEmail] } }, { $set: set }, { session });
        if (res.matchedCount !== 1) throw new Error(`Could not update ${r.id}; transaction rolled back.`);
        changed++;
      }
      const maxId = Math.max(0, ...plan.rows.filter((r) => r.role === 'student').map((r) => r.studentId));
      await db.collection('counters').updateOne({ _id: 'studentId' }, { $max: { seq: maxId } }, { upsert: true, session });
    });
  } finally {
    await session.endSession();
  }
  log(`migrate: ${changed} accounts updated, ${already} already migrated`);
  return { changed, already };
}

const IGNORE_ON_COMPARE = new Set(['email', 'studentId', 'passwordHash', 'mustChangePassword', 'passwordChangedAt', 'updatedAt']);
const stripFields = (doc) => Object.fromEntries(Object.entries(doc).filter(([k]) => !IGNORE_ON_COMPARE.has(k)));

// Compares the database with the backup and the plan. Returns { ok, failures, warnings, report }.
export async function verify(db, plan, { tag }) {
  const failures = [];
  const warnings = [];
  const manifest = await loadManifest(db, tag);
  if (!manifest?.verified) return { ok: false, failures: ['No verified backup.'], warnings, report: {} };
  const bk = (name) => db.collection(`${BACKUP_PREFIX}${tag}_${name}`);

  const before = await bk('users').find({}).toArray();
  const after = await db.collection('users').find({}).toArray();
  const afterById = new Map(after.map((u) => [idStr(u._id), u]));
  const roleCount = (list) => Object.fromEntries(['student', 'teacher', 'admin'].map((r) => [r, list.filter((u) => u.role === r).length]));
  const report = { usersBefore: roleCount(before), usersAfter: roleCount(after) };
  for (const r of ['student', 'teacher', 'admin']) if (report.usersBefore[r] !== report.usersAfter[r]) failures.push(`${r} count changed ${report.usersBefore[r]} -> ${report.usersAfter[r]}`);

  // Every account from the backup still exists; admins are byte-for-byte identical; others only changed the planned fields.
  const planById = new Map(plan.rows.map((r) => [r.id, r]));
  let adminsIdentical = 0;
  let hashMatches = 0;
  for (const b of before) {
    const a = afterById.get(idStr(b._id));
    if (!a) { failures.push(`Account ${b._id} is missing`); continue; }
    if (b.role === 'admin') {
      if (EJSON.stringify(a) === EJSON.stringify(b)) adminsIdentical++;
      else failures.push(`Admin ${b._id} changed`);
      continue;
    }
    if (EJSON.stringify(stripFields(a)) !== EJSON.stringify(stripFields(b))) failures.push(`Unplanned change on ${b._id}`);
    const p = planById.get(idStr(b._id));
    if (!p) { failures.push(`Account ${b._id} not in plan`); continue; }
    if (a.email !== p.newEmail) failures.push(`Login ID of ${b._id} not migrated`);
    if (p.role === 'student' && a.studentId !== p.studentId) failures.push(`Student ID of ${b._id} wrong`);
    if (a.passwordHash === p.passwordHash) hashMatches++;
    else failures.push(`Password of ${b._id} not the planned one`);
    if (a.passwordHash === b.passwordHash) failures.push(`Password of ${b._id} unchanged`);
    if (a.mustChangePassword) failures.push(`${b._id} still forced to change password`);
  }
  report.adminsIdentical = adminsIdentical;
  report.passwordHashesMatchPlan = hashMatches;

  const migrated = after.filter((u) => u.role === 'student' || u.role === 'teacher');
  const emails = migrated.map((u) => u.email);
  if (new Set(emails).size !== emails.length) failures.push('Duplicate login IDs');
  if (emails.some((e) => !e.endsWith(`@${LOGIN_DOMAIN}`))) failures.push('Some login IDs are not on the new format');
  const pwHashes = migrated.map((u) => u.passwordHash);
  report.uniquePasswordHashes = new Set(pwHashes).size;
  if (new Set(pwHashes).size !== pwHashes.length) failures.push('Two accounts share a password hash');
  const sids = migrated.filter((u) => u.role === 'student').map((u) => u.studentId);
  if (new Set(sids).size !== sids.length || sids.some((n) => !Number.isInteger(n))) failures.push('Student IDs missing or duplicated');
  report.studentIdRange = sids.length ? [Math.min(...sids), Math.max(...sids)] : [];
  const counter = await db.collection('counters').findOne({ _id: 'studentId' });
  report.studentIdCounter = counter?.seq ?? null;
  if (sids.length && (counter?.seq ?? 0) < Math.max(...sids)) failures.push('Student ID counter is behind the highest ID');

  // Section counts and relationships.
  const sectionCounts = async (coll) => Object.fromEntries((await coll.aggregate([{ $group: { _id: '$class', n: { $sum: 1 } } }]).toArray()).map((x) => [idStr(x._id), x.n]));
  const secBefore = await sectionCounts(bk('enrollments'));
  const secAfter = await sectionCounts(db.collection('enrollments'));
  if (JSON.stringify(Object.entries(secBefore).sort()) !== JSON.stringify(Object.entries(secAfter).sort())) failures.push('Section counts changed');
  const classes = await db.collection('classes').find({}).toArray();
  report.sections = classes.map((c) => ({ name: c.name, studentsBefore: secBefore[idStr(c._id)] || 0, studentsAfter: secAfter[idStr(c._id)] || 0 })).sort((a, b) => naturalCompare(a.name, b.name));
  const userIds = new Set(after.map((u) => idStr(u._id)));
  const dangling = async (coll, field) => (await db.collection(coll).distinct(field)).filter((id) => id && !userIds.has(idStr(id))).length;
  report.danglingRefs = {
    enrollmentsStudent: await dangling('enrollments', 'student'),
    teachingAssignmentsTeacher: await dangling('teachingassignments', 'teacher'),
    assessmentResultsStudent: await dangling('assessmentresults', 'student'),
    attendanceEntriesStudent: await dangling('attendancerecords', 'entries.student'),
    submissionsStudent: await dangling('submissions', 'student'),
  };
  for (const [k, v] of Object.entries(report.danglingRefs)) if (v) failures.push(`${v} dangling references in ${k}`);

  // Every other collection: same documents as in the backup (counts may only grow from normal use).
  report.collections = [];
  for (const entry of manifest.collections) {
    if (entry.name === 'users' || entry.name === 'counters') continue;
    const now = await collectionDigest(db.collection(entry.name));
    const same = now.sha256 === entry.sha256;
    report.collections.push({ name: entry.name, before: entry.count, after: now.count, identical: same });
    if (now.count < entry.count) failures.push(`${entry.name} lost documents (${entry.count} -> ${now.count})`);
    else if (!same) warnings.push(`${entry.name} changed since the backup (normal app activity?)`);
  }
  return { ok: failures.length === 0, failures, warnings, report };
}

// ---------- Plan transport (sandbox -> Render) ----------
// The plan travels as gzip+base64 in an environment variable. It holds bcrypt HASHES only, never passwords.
export function encodePlan(plan) {
  const json = JSON.stringify({ version: 1, rows: plan.rows.map(({ id, role, oldEmail, newEmail, studentId, passwordHash }) => ({ id, role, oldEmail, newEmail, studentId, passwordHash })) });
  return { b64: zlib.gzipSync(json).toString('base64'), sha256: sha256(json) };
}
export function decodePlan(b64, expectedSha) {
  const json = zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');
  if (expectedSha && sha256(json) !== expectedSha) throw new Error('Plan checksum mismatch.');
  return JSON.parse(json);
}
