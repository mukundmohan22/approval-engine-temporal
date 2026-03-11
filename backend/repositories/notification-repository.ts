import { db } from './db.js';

export class NotificationRepository {
  async create(params: {
    workflowInstanceId?: string | null;
    approvalTaskId?: string | null;
    channel: string;
    recipient: string;
    payload: Record<string, unknown>;
    status?: string;
  }) {
    const result = await db.query(
      `INSERT INTO notifications (workflow_instance_id, approval_task_id, channel, recipient, payload, status)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [
        params.workflowInstanceId ?? null,
        params.approvalTaskId ?? null,
        params.channel,
        params.recipient,
        params.payload,
        params.status ?? 'PENDING'
      ]
    );
    return result.rows[0];
  }

  async markSent(notificationId: string) {
    await db.query(
      'UPDATE notifications SET status = $2, sent_at = NOW() WHERE id = $1',
      [notificationId, 'SENT']
    );
  }
}
