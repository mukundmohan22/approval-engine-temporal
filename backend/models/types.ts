export type WorkflowStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'APPROVED'
  | 'REJECTED'
  | 'COMPLETED'
  | 'ESCALATED';

export type TaskStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ESCALATED';

export type RuleActionType = 'AUTO_APPROVE' | 'ADD_STAGE' | 'ESCALATE' | 'PARALLEL_STAGE';

export interface WorkflowDefinition {
  stages: ApprovalStage[];
}

export interface ApprovalStage {
  key: string;
  type: 'approval' | 'notification';
  approvalMode?: 'ANY' | 'ALL';
  approverSource?: {
    type: 'role' | 'user';
    value: string;
  };
  escalationAfterHours?: number;
  reminderEveryHours?: number;
  parallelGroup?: string;
  condition?: string;
}

export interface RuleRecord {
  id: string;
  workflow_key: string;
  priority: number;
  condition_expression: string;
  action_type: RuleActionType;
  action_config: Record<string, unknown>;
  is_active: boolean;
}

export interface EvaluatedStage {
  stageKey: string;
  approvers: string[];
  approvalMode: 'ANY' | 'ALL';
  escalationAfterHours?: number;
  reminderEveryHours?: number;
  automatic?: boolean;
  metadata?: Record<string, unknown>;
}

export interface WorkflowExecutionPlan {
  workflowKey: string;
  autoApproved: boolean;
  stages: EvaluatedStage[];
  metadata?: Record<string, unknown>;
}

export interface ApprovalSignalPayload {
  taskId: string;
  actorId: string;
  decision: 'APPROVED' | 'REJECTED';
  comments?: string;
  timestamp: string;
}
