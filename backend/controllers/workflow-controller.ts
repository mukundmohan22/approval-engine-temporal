import { Request, Response } from 'express';
import { z } from 'zod';
import { RequestService } from '../services/request-service.js';
import { WorkflowRepository } from '../repositories/workflow-repository.js';

const startSchema = z.object({
  workflowKey: z.string(),
  requesterId: z.string().uuid(),
  payload: z.record(z.any())
});

export class WorkflowController {
  constructor(
    private readonly requestService = new RequestService(),
    private readonly workflowRepository = new WorkflowRepository()
  ) {}

  start = async (req: Request, res: Response) => {
    const payload = startSchema.parse(req.body);
    const result = await this.requestService.startWorkflow(payload);
    res.status(202).json(result);
  };

  getById = async (req: Request, res: Response) => {
    const workflow = await this.workflowRepository.getWorkflowDetails(req.params.id);
    if (!workflow) {
      res.status(404).json({ message: 'Workflow instance not found' });
      return;
    }

    res.json(workflow);
  };
}
