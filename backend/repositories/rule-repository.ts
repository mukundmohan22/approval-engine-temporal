import { db } from './db.js';
import { RuleRecord } from '../models/types.js';

export class RuleRepository {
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
}
