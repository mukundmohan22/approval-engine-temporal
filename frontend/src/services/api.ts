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
  stage_key: string;
  status: string;
  approver_id: string;
  comments?: string;
  created_at: string;
}

export async function getTasks(userId: string): Promise<ApprovalTask[]> {
  const response = await fetch(`${API_BASE_URL}/tasks?userId=${userId}`);
  if (!response.ok) {
    throw new Error(await readError(response, 'Unable to load tasks'));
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
