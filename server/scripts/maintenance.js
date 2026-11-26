// One-time production maintenance runner (account login-ID / password migration, 2026-11).
// Does NOTHING unless MAINT_MODE is set, so it is safe to leave in front of the normal start command:
//   node server/scripts/maintenance.js && npm start
// MAINT_MODE: comma list of  inventory | backup | migrate | verify
//   MAINT_BACKUP_TAG      backup name, e.g. 20261125 (collections bk_<tag>_<name>)
//   MAINT_PUBKEY_B64      optional RSA public key (PEM, base64): also prints an ENCRYPTED copy of the users
//                         collection to the log, so a copy exists outside the database. Unreadable without the private key.
//   MIGRATION_PLAN_B64 / MIGRATION_PLAN_SHA256   the plan (bcrypt hashes only, never passwords)
// Output lines start with "MAINT|". No passwords, password hashes or secrets are ever printed.
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import mongoose from 'mongoose';
import { env } from '../src/config/env.js';
import { buildPlan, readSnapshot, backup, apply, verify, decodePlan } from './migration/accountMigration.js';

const { EJSON } = mongoose.mongo.BSON;
const modes = String(process.env.MAINT_MODE || '').split(',').map((s) => s.trim()).filter(Boolean);
const out = (kind, data) => console.log(`MAINT|${kind}|${typeof data === 'string' ? data : JSON.stringify(data)}`);

async function inventory(db) {
  const names = (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name).sort();
  const counts = {};
  for (const n of names) counts[n] = await db.collection(n).countDocuments();
  out('COUNTS', counts);
  const snap = await readSnapshot(db);
  for (const c of snap.classes) out('CLASS', { id: String(c._id), name: c.name, academicYear: c.academicYear });
  for (const s of await db.collection('subjects').find({}, { projection: { code: 1, name: 1 } }).toArray()) out('SUBJECT', { id: String(s._id), code: s.code, name: s.name });
  for (const u of snap.users) out('USER', { id: String(u._id), role: u.role, name: u.name, email: u.email, rollNumber: u.rollNumber || '', status: u.status || 'active', studentId: u.studentId ?? null, mustChangePassword: Boolean(u.mustChangePassword), isDemo: Boolean(u.isDemo), createdAt: u.createdAt });
  for (const e of snap.enrollments) out('ENROLL', { student: String(e.student), class: String(e.class) });
  for (const t of await db.collection('teachingassignments').find({}).toArray()) out('TEACH', { teacher: String(t.teacher), class: String(t.class), subject: String(t.subject) });
  const plan = buildPlan(snap);
  out('PLANCHECK', { issues: plan.issues, sections: plan.sections, counts: plan.counts });
}

function encryptedUsersDump(docs, pubB64) {
  const pub = Buffer.from(pubB64, 'base64').toString('utf8');
  const key = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(zlib.gzipSync(EJSON.stringify(docs, { relaxed: false }))), cipher.final()]);
  const wrapped = crypto.publicEncrypt({ key: pub, oaepHash: 'sha256' }, key);
  const blob = Buffer.from(JSON.stringify({ k: wrapped.toString('base64'), iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), d: body.toString('base64') })).toString('base64');
  const size = 6000;
  const parts = Math.ceil(blob.length / size);
  for (let i = 0; i < parts; i++) out('DUMP', `${i + 1}/${parts}|${blob.slice(i * size, (i + 1) * size)}`);
  out('DUMPSHA', crypto.createHash('sha256').update(blob).digest('hex'));
}

async function main() {
  if (modes.length === 0) return; // normal start: nothing to do
  const tag = process.env.MAINT_BACKUP_TAG || '';
  out('START', { modes, tag, at: new Date().toISOString() });
  await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 15000 });
  const db = mongoose.connection.db;
  const client = mongoose.connection.getClient();
  const plan = process.env.MIGRATION_PLAN_B64 ? decodePlan(process.env.MIGRATION_PLAN_B64, process.env.MIGRATION_PLAN_SHA256) : null;

  for (const mode of modes) {
    if (mode === 'inventory') await inventory(db);
    else if (mode === 'backup') {
      const m = await backup(db, tag, (msg) => out('LOG', msg));
      out('BACKUP', { tag: m.tag, verified: m.verified, collections: m.collections.map(({ name, count, sha256, ok }) => ({ name, count, sha256: sha256.slice(0, 16), ok })) });
      if (process.env.MAINT_PUBKEY_B64) encryptedUsersDump(await db.collection(`bk_${tag}_users`).find({}).sort({ _id: 1 }).toArray(), process.env.MAINT_PUBKEY_B64);
    } else if (mode === 'migrate') {
      if (!plan) throw new Error('MIGRATION_PLAN_B64 is not set.');
      out('MIGRATE', await apply(db, client, plan, { tag, log: (msg) => out('LOG', msg) }));
    } else if (mode === 'verify') {
      if (!plan) throw new Error('MIGRATION_PLAN_B64 is not set.');
      const v = await verify(db, plan, { tag });
      out('VERIFY', v);
      if (!v.ok) throw new Error('Verification failed.');
    } else throw new Error(`Unknown MAINT_MODE "${mode}".`);
  }
  out('DONE', 'ok');
}

main()
  .catch((err) => {
    out('FAILED', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
