import { db } from './db.js';

export class TaskRepository {
  async createTask(params: {
    workflowInstanceId: string;
    requestId: string;
    stageKey: string;
    approverId?: string | null;
    approverRole?: string | null;
    status: string;
    metadata?: Record<string, unknown>;
    dueAt?: Date | null;
  }) {
    const result = await db.query(
      `INSERT INTO approval_tasks
        (workflow_instance_id, request_id, stage_key, approver_id, approver_role, status, metadata, due_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        params.workflowInstanceId,
        params.requestId,
        params.stageKey,
        params.approverId ?? null,
        params.approverRole ?? null,
        params.status,
        params.metadata ?? {},
        params.dueAt ?? null
      ]
    );
    return result.rows[0];
  }

  async resolveTask(taskId: string, status: 'APPROVED' | 'REJECTED' | 'ESCALATED', comments?: string) {
    const result = await db.query(
      `UPDATE approval_tasks
       SET status = $2, comments = COALESCE($3, comments), completed_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [taskId, status, comments ?? null]
    );
    return result.rows[0] ?? null;
  }

  async findPendingByUser(userId: string) {
    const result = await db.query(
      `SELECT *
       FROM approval_tasks
       WHERE approver_id = $1 AND status = 'PENDING'
       ORDER BY created_at DESC`,
      [userId]
    );
    return result.rows;
  }

  async findPastByUser(userId: string) {
    const result = await db.query(
      `SELECT *
       FROM approval_tasks
       WHERE approver_id = $1 AND status <> 'PENDING'
       ORDER BY COALESCE(completed_at, created_at) DESC`,
      [userId]
    );
    return result.rows;
  }

  async getTaskById(taskId: string) {
    const result = await db.query('SELECT * FROM approval_tasks WHERE id = $1 LIMIT 1', [taskId]);
    return result.rows[0] ?? null;
  }
}
