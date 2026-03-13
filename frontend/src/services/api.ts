const API_BASE_URL = '/api';

async function readError(response: Response, fallback: string) {
  try {
    const data = await response.json();
    if (data?.message && typeof data.message === 'string') {
      return data.message;
    }
  } catch {
    try {
      const text = await response.text();
      if (text) {
        return text;
      }
    } catch {
      return fallback;
    }
  }

  return fallback;
}

export interface ApprovalTask {
  id: string;
  workflow_instance_id: string;
  request_id: string;
  stage_key: string;
  status: string;
  approver_id: string;
  approver_role?: string;
  comments?: string;
  created_at: string;
  completed_at?: string | null;
}

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface WorkflowDefinitionSummary {
  id: string;
  key: string;
  name: string;
  version: number;
  definition: {
    stages: Array<{
      key: string;
      type: string;
      approvalMode?: string;
      approverSource?: {
        type: string;
        value: string;
      };
    }>;
  };
}

export interface WorkflowStageDefinition {
  key: string;
  type: string;
  approvalMode?: string;
  approverSource?: {
    type: string;
    value: string;
  };
}

export interface WorkflowInstanceSummary {
  id: string;
  workflow_key: string;
  workflow_name: string;
  status: string;
  current_stage?: string | null;
  request_payload: Record<string, unknown>;
  started_at: string;
  completed_at?: string | null;
  requester_id: string;
}

export interface WorkflowInstanceDetail extends WorkflowInstanceSummary {
  workflow_definition: {
    stages: WorkflowStageDefinition[];
  };
  tasks: Array<{
    id: string;
    stageKey: string;
    approverId?: string;
    approverRole?: string;
    status: string;
    comments?: string;
    createdAt: string;
    completedAt?: string | null;
  }>;
}

export interface WorkflowCreatePayload {
  key: string;
  name: string;
  version?: number;
  definition: {
    stages: Array<{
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
    }>;
  };
}

export interface ApprovalRule {
  id: string;
  workflow_key: string;
  priority: number;
  condition_expression: string;
  action_type: 'AUTO_APPROVE' | 'ADD_STAGE' | 'ESCALATE' | 'PARALLEL_STAGE';
  action_config: Record<string, unknown>;
  is_active: boolean;
}

export async function getTasks(userId: string, view: 'pending' | 'history' | 'all' = 'pending'): Promise<ApprovalTask[]> {
  const response = await fetch(`${API_BASE_URL}/tasks?userId=${userId}&view=${view}`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load tasks'));
  }
  return response.json();
}

export async function getUsers(role?: string): Promise<UserRecord[]> {
  const suffix = role ? `?role=${encodeURIComponent(role)}` : '';
  const response = await fetch(`${API_BASE_URL}/users${suffix}`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load users'));
  }
  return response.json();
}

export async function getWorkflows(): Promise<WorkflowDefinitionSummary[]> {
  const response = await fetch(`${API_BASE_URL}/workflows`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load workflows'));
  }
  return response.json();
}

export async function createWorkflow(payload: WorkflowCreatePayload) {
  const response = await fetch(`${API_BASE_URL}/workflows`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to create workflow'));
  }
  return response.json();
}

export async function getWorkflowInstances(requesterId: string, view: 'active' | 'all' = 'active'): Promise<WorkflowInstanceSummary[]> {
  const response = await fetch(
    `${API_BASE_URL}/workflow-instances?requesterId=${encodeURIComponent(requesterId)}&view=${view}`
  );
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load workflow instances'));
  }
  return response.json();
}

export async function getWorkflowInstance(id: string): Promise<WorkflowInstanceDetail> {
  const response = await fetch(`${API_BASE_URL}/workflow/${id}`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load workflow details'));
  }
  return response.json();
}

export async function getRules(workflowKey: string): Promise<ApprovalRule[]> {
  const response = await fetch(`${API_BASE_URL}/rules?workflowKey=${encodeURIComponent(workflowKey)}`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load rules'));
  }
  return response.json();
}

export async function createRule(payload: {
  workflowKey: string;
  priority: number;
  conditionExpression: string;
  actionType: 'AUTO_APPROVE' | 'ADD_STAGE' | 'ESCALATE' | 'PARALLEL_STAGE';
  actionConfig: Record<string, unknown>;
}) {
  const response = await fetch(`${API_BASE_URL}/rules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to create rule'));
  }
  return response.json();
}

export async function startWorkflow(payload: {
  workflowKey: string;
  requesterId: string;
  payload: Record<string, unknown>;
}) {
  const response = await fetch(`${API_BASE_URL}/workflow/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to start workflow'));
  }
  return response.json();
}

export async function submitDecision(path: 'approve' | 'reject', payload: {
  taskId: string;
  actorId: string;
  comments?: string;
}) {
  const response = await fetch(`${API_BASE_URL}/approval/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    throw new Error(await readError(response, `Unable to ${path} task`));
  }
  return response.json();
}
