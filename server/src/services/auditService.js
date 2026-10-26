import { AuditLog } from '../models/index.js';

export function audit(actorId, action, entityType, entityId, before, after) {
  return AuditLog.create({ actor: actorId, action, entityType, entityId, before, after });
}
