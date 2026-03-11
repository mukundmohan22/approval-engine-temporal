import { randomUUID } from 'node:crypto';
import { WorkflowOrchestrationService } from './workflow-orchestration-service.js';
import { WorkflowRepository } from '../repositories/workflow-repository.js';
import { AuditRepository } from '../repositories/audit-repository.js';

export class RequestService {
  constructor(
    private readonly workflowRepository = new WorkflowRepository(),
    private readonly workflowOrchestrationService = new WorkflowOrchestrationService(),
    private readonly auditRepository = new AuditRepository()
  ) {}

  async startWorkflow(params: {
    workflowKey: string;
    requesterId: string;
    payload: Record<string, unknown>;
  }) {
    const workflowDefinition = await this.workflowRepository.getDefinitionByKey(params.workflowKey);
    if (!workflowDefinition) {
      throw new Error(`Workflow definition not found for key ${params.workflowKey}`);
    }

    const temporalWorkflowId = `approval-${params.workflowKey}-${randomUUID()}`;

    const instance = await this.workflowRepository.createInstance({
      workflowId: workflowDefinition.id,
      workflowKey: params.workflowKey,
      temporalWorkflowId,
      requesterId: params.requesterId,
      status: 'PENDING',
      currentStage: null,
      requestPayload: params.payload
    });

    const handle = await this.workflowOrchestrationService.startApprovalWorkflow({
      workflowId: temporalWorkflowId,
      workflowKey: params.workflowKey,
      requesterId: params.requesterId,
      payload: {
        instanceId: instance.id,
        ...params.payload
      }
    });

    await this.workflowRepository.attachTemporalRun(instance.id, handle.firstExecutionRunId, 'IN_PROGRESS');

    await this.auditRepository.log({
      workflowInstanceId: instance.id,
      actorId: params.requesterId,
      action: 'WORKFLOW_STARTED',
      details: {
        workflowKey: params.workflowKey,
        temporalWorkflowId
      }
    });

    return {
      instanceId: instance.id,
      temporalWorkflowId
    };
  }
}
