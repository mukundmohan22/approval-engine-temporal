import { Request, Response } from 'express';
import { z } from 'zod';
import { RuleRepository } from '../repositories/rule-repository.js';
import { WorkflowRepository } from '../repositories/workflow-repository.js';

const listSchema = z.object({
  workflowKey: z.string().min(1)
});

const createRuleSchema = z.object({
  workflowKey: z.string().min(1),
  priority: z.coerce.number().int().min(1).default(100),
  conditionExpression: z.string().min(1),
  actionType: z.enum(['AUTO_APPROVE', 'ADD_STAGE', 'ESCALATE', 'PARALLEL_STAGE']),
  actionConfig: z.record(z.any()).default({})
});

export class RuleController {
  constructor(
    private readonly ruleRepository = new RuleRepository(),
    private readonly workflowRepository = new WorkflowRepository()
  ) {}

  list = async (req: Request, res: Response) => {
    const query = listSchema.parse({
      workflowKey: req.query.workflowKey
    });
    const rules = await this.ruleRepository.listRules(query.workflowKey);
    res.json(rules);
  };

  create = async (req: Request, res: Response) => {
    const payload = createRuleSchema.parse(req.body);
    const workflow = await this.workflowRepository.getDefinitionByKey(payload.workflowKey);
    if (!workflow) {
      res.status(404).json({ message: `Workflow ${payload.workflowKey} not found` });
      return;
    }

    const rule = await this.ruleRepository.createRule(payload);
    res.status(201).json(rule);
  };
}
