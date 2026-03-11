import { Router } from 'express';
import { WorkflowController } from '../controllers/workflow-controller.js';
import { ApprovalController } from '../controllers/approval-controller.js';
import { asyncHandler } from './async-handler.js';

const router = Router();
const workflowController = new WorkflowController();
const approvalController = new ApprovalController();

router.post('/workflow/start', asyncHandler(workflowController.start));
router.get('/workflow/:id', asyncHandler(workflowController.getById));
router.post('/approval/approve', asyncHandler(approvalController.approve));
router.post('/approval/reject', asyncHandler(approvalController.reject));
router.get('/tasks', asyncHandler(approvalController.listTasks));

export { router };
