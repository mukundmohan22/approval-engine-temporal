import { Request, Response } from 'express';
import { z } from 'zod';
import { WorkflowRepository } from '../repositories/workflow-repository.js';

const stageSchema = z.object({
  key: z.string().min(1),
  type: z.enum(['approval', 'notification']),
  approvalMode: z.enum(['ANY', 'ALL']).optional(),
  approverSource: z
    .object({
      type: z.enum(['role', 'user']),
      value: z.string().min(1)
    })
    .optional(),
  escalationAfterHours: z.coerce.number().int().positive().optional(),
  reminderEveryHours: z.coerce.number().int().positive().optional(),
  parallelGroup: z.string().optional(),
  condition: z.string().optional()
});

const createWorkflowSchema = z.object({
  key: z.string().min(1).regex(/^[a-z0-9_]+$/),
  name: z.string().min(1),
  version: z.coerce.number().int().positive().default(1),
  definition: z.object({
    stages: z.array(stageSchema).min(1)
  })
});

export class WorkflowDefinitionController {
  constructor(private readonly workflowRepository = new WorkflowRepository()) {}

  list = async (_req: Request, res: Response) => {
    const workflows = await this.workflowRepository.listActiveWorkflows();
    res.json(workflows);
  };

  create = async (req: Request, res: Response) => {
    const payload = createWorkflowSchema.parse(req.body);
    const existing = await this.workflowRepository.getDefinitionByKey(payload.key);
    if (existing) {
      res.status(409).json({ message: `Workflow ${payload.key} already exists` });
      return;
    }

    const workflow = await this.workflowRepository.createWorkflow(payload);
    res.status(201).json(workflow);
  };
}
