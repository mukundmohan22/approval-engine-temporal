import { Connection, WorkflowClient } from '@temporalio/client';
import { env } from '../config/env.js';

export class WorkflowOrchestrationService {
  private clientPromise: Promise<WorkflowClient> | null = null;

  private async getClient() {
    if (!this.clientPromise) {
      this.clientPromise = Connection.connect({ address: env.TEMPORAL_ADDRESS }).then(
        (connection) =>
          new WorkflowClient({
            connection,
            namespace: env.TEMPORAL_NAMESPACE
          })
      );
    }

    return this.clientPromise;
  }

  async startApprovalWorkflow(input: {
    workflowId: string;
    workflowKey: string;
    requesterId: string;
    payload: Record<string, unknown>;
  }) {
    const client = await this.getClient();
    return client.start('approvalWorkflow', {
      taskQueue: env.TEMPORAL_TASK_QUEUE,
      workflowId: input.workflowId,
      args: [input]
    });
  }

  async signalApproval(input: {
    temporalWorkflowId: string;
    taskId: string;
    actorId: string;
    decision: 'APPROVED' | 'REJECTED';
    comments?: string;
  }) {
    const client = await this.getClient();
    const handle = client.getHandle(input.temporalWorkflowId);
    await handle.signal('approvalDecision', {
      taskId: input.taskId,
      actorId: input.actorId,
      decision: input.decision,
      comments: input.comments,
      timestamp: new Date().toISOString()
    });
  }
}
