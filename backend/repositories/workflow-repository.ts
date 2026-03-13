import { db } from './db.js';

export class WorkflowRepository {
  async listActiveWorkflows() {
    const result = await db.query(
      `SELECT id, key, name, version, definition, created_at, updated_at
       FROM workflows
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );
    return result.rows;
  }

  async getDefinitionByKey(workflowKey: string) {
    const result = await db.query(
      'SELECT id, key, name, version, definition FROM workflows WHERE key = $1 AND is_active = TRUE LIMIT 1',
      [workflowKey]
    );
    return result.rows[0] ?? null;
  }

  async createWorkflow(params: {
    key: string;
    name: string;
    version?: number;
    definition: Record<string, unknown>;
  }) {
    const result = await db.query(
      `INSERT INTO workflows (key, name, version, definition)
       VALUES ($1::varchar, $2::varchar, $3::int, $4::jsonb)
       RETURNING id, key, name, version, definition, is_active, created_at, updated_at`,
      [params.key, params.name, params.version ?? 1, params.definition]
    );
    return result.rows[0];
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
              w.name AS workflow_name,
              w.definition AS workflow_definition,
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
       LEFT JOIN workflows w ON w.id = wi.workflow_id
       LEFT JOIN approval_tasks t ON t.workflow_instance_id = wi.id
       WHERE wi.id = $1
       GROUP BY wi.id, w.name, w.definition`,
      [instanceId]
    );
    return result.rows[0] ?? null;
  }

  async listInstances(params: {
    requesterId?: string;
    statuses?: string[];
  }) {
    const values: Array<string | string[]> = [];
    const conditions: string[] = [];

    if (params.requesterId) {
      values.push(params.requesterId);
      conditions.push(`wi.requester_id = $${values.length}::uuid`);
    }

    if (params.statuses && params.statuses.length > 0) {
      values.push(params.statuses);
      conditions.push(`wi.status = ANY($${values.length}::varchar[])`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await db.query(
      `SELECT wi.id,
              wi.workflow_key,
              wi.status,
              wi.current_stage,
              wi.request_payload,
              wi.started_at,
              wi.completed_at,
              wi.requester_id,
              w.name AS workflow_name
       FROM workflow_instances wi
       LEFT JOIN workflows w ON w.id = wi.workflow_id
       ${whereClause}
       ORDER BY wi.started_at DESC`,
      values
    );
    return result.rows;
  }
}
