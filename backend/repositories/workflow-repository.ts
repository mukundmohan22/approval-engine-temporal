import { db } from './db.js';

export class WorkflowRepository {
  async getDefinitionByKey(workflowKey: string) {
    const result = await db.query(
      'SELECT id, key, name, version, definition FROM workflows WHERE key = $1 AND is_active = TRUE LIMIT 1',
      [workflowKey]
    );
    return result.rows[0] ?? null;
  }

  async createInstance(params: {
    workflowId?: string;
    workflowKey: string;
    temporalWorkflowId: string;
    temporalRunId?: string;
    requesterId: string;
    status: string;
    currentStage?: string | null;
    requestPayload: Record<string, unknown>;
    evaluatedPlan?: Record<string, unknown> | null;
  }) {
    const result = await db.query(
      `INSERT INTO workflow_instances
        (workflow_id, workflow_key, temporal_workflow_id, temporal_run_id, requester_id, status, current_stage, request_payload, evaluated_plan)
       VALUES ($1::uuid,$2::varchar,$3::varchar,$4::varchar,$5::uuid,$6::varchar,$7::varchar,$8::jsonb,$9::jsonb)
       RETURNING *`,
      [
        params.workflowId ?? null,
        params.workflowKey,
        params.temporalWorkflowId,
        params.temporalRunId ?? null,
        params.requesterId,
        params.status,
        params.currentStage ?? null,
        params.requestPayload,
        params.evaluatedPlan ?? null
      ]
    );
    return result.rows[0];
  }

  async updateInstanceStatus(instanceId: string, status: string, currentStage?: string | null) {
    const result = await db.query(
      `UPDATE workflow_instances
       SET status = $2::varchar,
           current_stage = $3::varchar,
           completed_at = CASE
             WHEN $2::varchar IN ('COMPLETED', 'APPROVED', 'REJECTED') THEN NOW()
             ELSE completed_at
           END
       WHERE id = $1::uuid
       RETURNING *`,
      [instanceId, status, currentStage ?? null]
    );
    return result.rows[0];
  }

  async attachTemporalRun(instanceId: string, temporalRunId: string, status = 'IN_PROGRESS') {
    const result = await db.query(
      `UPDATE workflow_instances
       SET temporal_run_id = $2::varchar, status = $3::varchar
       WHERE id = $1::uuid
       RETURNING *`,
      [instanceId, temporalRunId, status]
    );
    return result.rows[0];
  }

  async findByTemporalWorkflowId(temporalWorkflowId: string) {
    const result = await db.query(
      'SELECT * FROM workflow_instances WHERE temporal_workflow_id = $1 LIMIT 1',
      [temporalWorkflowId]
    );
    return result.rows[0] ?? null;
  }

  async getWorkflowDetails(instanceId: string) {
    const result = await db.query(
      `SELECT wi.*,
              COALESCE(
                json_agg(
                  json_build_object(
                    'id', t.id,
                    'stageKey', t.stage_key,
                    'approverId', t.approver_id,
                    'approverRole', t.approver_role,
                    'status', t.status,
                    'comments', t.comments,
                    'createdAt', t.created_at,
                    'completedAt', t.completed_at
                  )
                ) FILTER (WHERE t.id IS NOT NULL),
                '[]'::json
              ) AS tasks
       FROM workflow_instances wi
       LEFT JOIN approval_tasks t ON t.workflow_instance_id = wi.id
       WHERE wi.id = $1
       GROUP BY wi.id`,
      [instanceId]
    );
    return result.rows[0] ?? null;
  }
}
