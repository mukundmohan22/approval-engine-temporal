import { RuleRepository } from '../repositories/rule-repository.js';
import { UserRepository } from '../repositories/user-repository.js';
import { ExpressionEvaluator } from './expression-evaluator.js';
import { EvaluatedStage, WorkflowExecutionPlan, WorkflowDefinition } from '../models/types.js';

export class RuleEngineService {
  constructor(
    private readonly ruleRepository = new RuleRepository(),
    private readonly userRepository = new UserRepository(),
    private readonly evaluator = new ExpressionEvaluator()
  ) {}

  async buildExecutionPlan(params: {
    workflowKey: string;
    payload: Record<string, unknown>;
    definition: WorkflowDefinition;
  }): Promise<WorkflowExecutionPlan> {
    const rules = await this.ruleRepository.listActiveRules(params.workflowKey);
    const stages: EvaluatedStage[] = [];
    let autoApproved = false;

    for (const rule of rules) {
      const matches = this.evaluator.evaluateBoolean(rule.condition_expression, params.payload);
      if (!matches) {
        continue;
      }

      if (rule.action_type === 'AUTO_APPROVE') {
        autoApproved = true;
      }

      if (rule.action_type === 'ADD_STAGE' || rule.action_type === 'PARALLEL_STAGE') {
        const stageDef = params.definition.stages.find(
          (stage) => stage.key === String(rule.action_config.stageKey)
        );
        if (!stageDef) {
          continue;
        }

        const approvers = await this.resolveApprovers(
          stageDef.approverSource?.type ?? 'role',
          String(rule.action_config.approver ?? stageDef.approverSource?.value ?? '')
        );

        stages.push({
          stageKey: stageDef.key,
          approvers,
          approvalMode: stageDef.approvalMode ?? 'ANY',
          escalationAfterHours: stageDef.escalationAfterHours ?? 24,
          reminderEveryHours: stageDef.reminderEveryHours ?? 8,
          metadata: {
            ruleId: rule.id,
            parallelGroup: stageDef.parallelGroup ?? null
          }
        });
      }
    }

    return {
      workflowKey: params.workflowKey,
      autoApproved,
      stages
    };
  }

  private async resolveApprovers(sourceType: 'role' | 'user', sourceValue: string): Promise<string[]> {
    if (sourceType === 'user') {
      return [sourceValue];
    }

    const users = await this.userRepository.findByRole(sourceValue);
    return users.map((user) => user.id);
  }
}
