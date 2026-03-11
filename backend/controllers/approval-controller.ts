import { Request, Response } from 'express';
import { z } from 'zod';
import { TaskRepository } from '../repositories/task-repository.js';
import { WorkflowRepository } from '../repositories/workflow-repository.js';
import { WorkflowOrchestrationService } from '../services/workflow-orchestration-service.js';

const decisionSchema = z.object({
  taskId: z.string().uuid(),
  actorId: z.string().uuid(),
  comments: z.string().optional()
});

export class ApprovalController {
  constructor(
    private readonly taskRepository = new TaskRepository(),
    private readonly workflowRepository = new WorkflowRepository(),
    private readonly workflowOrchestrationService = new WorkflowOrchestrationService()
  ) {}

  approve = async (req: Request, res: Response) => {
    const payload = decisionSchema.parse(req.body);
    await this.forwardDecision(payload, 'APPROVED');
    res.status(202).json({ status: 'queued' });
  };

  reject = async (req: Request, res: Response) => {
    const payload = decisionSchema.parse(req.body);
    await this.forwardDecision(payload, 'REJECTED');
    res.status(202).json({ status: 'queued' });
  };

  listTasks = async (req: Request, res: Response) => {
    const userId = z.string().uuid().parse(req.query.userId);
    const tasks = await this.taskRepository.findPendingByUser(userId);
    res.json(tasks);
  };

  private async forwardDecision(
    payload: z.infer<typeof decisionSchema>,
    decision: 'APPROVED' | 'REJECTED'
  ) {
    const task = await this.taskRepository.getTaskById(payload.taskId);
    if (!task) {
      throw new Error('Task not found');
    }

    const workflowInstance = await this.workflowRepository.getWorkflowDetails(task.workflow_instance_id);
    if (!workflowInstance) {
      throw new Error('Workflow instance not found');
    }

    await this.workflowOrchestrationService.signalApproval({
      temporalWorkflowId: workflowInstance.temporal_workflow_id,
      taskId: payload.taskId,
      actorId: payload.actorId,
      decision,
      comments: payload.comments
    });
  }
}
