import { db } from './db.js';
import { RuleRecord } from '../models/types.js';

export class RuleRepository {
  async listRules(workflowKey: string): Promise<RuleRecord[]> {
    const result = await db.query(
      `SELECT id, workflow_key, priority, condition_expression, action_type, action_config, is_active
       FROM rules
       WHERE workflow_key = $1
       ORDER BY priority ASC, created_at ASC`,
      [workflowKey]
    );
    return result.rows;
  }

  async listActiveRules(workflowKey: string): Promise<RuleRecord[]> {
    const result = await db.query(
      `SELECT id, workflow_key, priority, condition_expression, action_type, action_config, is_active
       FROM rules
       WHERE workflow_key = $1 AND is_active = TRUE
       ORDER BY priority ASC`,
      [workflowKey]
    );
    return result.rows;
  }

  async createRule(params: {
    workflowKey: string;
    priority: number;
    conditionExpression: string;
    actionType: string;
    actionConfig: Record<string, unknown>;
  }) {
    const result = await db.query(
      `INSERT INTO rules (workflow_key, priority, condition_expression, action_type, action_config)
       VALUES ($1::varchar, $2::int, $3::text, $4::varchar, $5::jsonb)
       RETURNING id, workflow_key, priority, condition_expression, action_type, action_config, is_active`,
      [
        params.workflowKey,
        params.priority,
        params.conditionExpression,
        params.actionType,
        params.actionConfig
      ]
    );
    return result.rows[0];
  }
}
