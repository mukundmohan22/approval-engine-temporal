import { Router } from 'express';
import { WorkflowController } from '../controllers/workflow-controller.js';
import { ApprovalController } from '../controllers/approval-controller.js';
import { RuleController } from '../controllers/rule-controller.js';
import { WorkflowDefinitionController } from '../controllers/workflow-definition-controller.js';
import { UserController } from '../controllers/user-controller.js';
import { asyncHandler } from './async-handler.js';

const router = Router();
const workflowController = new WorkflowController();
const approvalController = new ApprovalController();
const ruleController = new RuleController();
const workflowDefinitionController = new WorkflowDefinitionController();
const userController = new UserController();

router.get('/users', asyncHandler(userController.list));
router.get('/workflows', asyncHandler(workflowDefinitionController.list));
router.post('/workflows', asyncHandler(workflowDefinitionController.create));
router.get('/workflow-instances', asyncHandler(workflowController.listInstances));
router.post('/workflow/start', asyncHandler(workflowController.start));
router.get('/workflow/:id', asyncHandler(workflowController.getById));
router.get('/rules', asyncHandler(ruleController.list));
router.post('/rules', asyncHandler(ruleController.create));
router.post('/approval/approve', asyncHandler(approvalController.approve));
router.post('/approval/reject', asyncHandler(approvalController.reject));
router.get('/tasks', asyncHandler(approvalController.listTasks));

export { router };
