import { Request, Response } from 'express';
import { z } from 'zod';
import { RequestService } from '../services/request-service.js';
import { WorkflowRepository } from '../repositories/workflow-repository.js';

const startSchema = z.object({
  workflowKey: z.string(),
  requesterId: z.string().uuid(),
  payload: z.record(z.any())
});

const listInstancesSchema = z.object({
  requesterId: z.string().uuid().optional(),
  view: z.enum(['active', 'all']).default('active')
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

  listInstances = async (req: Request, res: Response) => {
    const query = listInstancesSchema.parse({
      requesterId: req.query.requesterId,
      view: req.query.view ?? 'active'
    });

    const statuses =
      query.view === 'active'
        ? ['PENDING', 'IN_PROGRESS', 'ESCALATED']
        : undefined;

    const workflows = await this.workflowRepository.listInstances({
      requesterId: query.requesterId,
      statuses
    });

    res.json(workflows);
  };
}
