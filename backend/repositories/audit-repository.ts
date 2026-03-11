import { db } from './db.js';

export class AuditRepository {
  async log(params: {
    workflowInstanceId?: string | null;
    approvalTaskId?: string | null;
    actorId?: string | null;
    action: string;
    details?: Record<string, unknown>;
  }) {
    await db.query(
      `INSERT INTO audit_logs (workflow_instance_id, approval_task_id, actor_id, action, details)
       VALUES ($1,$2,$3,$4,$5)`,
      [
        params.workflowInstanceId ?? null,
        params.approvalTaskId ?? null,
        params.actorId ?? null,
        params.action,
        params.details ?? {}
      ]
    );
  }
}
