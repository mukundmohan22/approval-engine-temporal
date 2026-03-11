import { TaskRepository } from '../../repositories/task-repository.js';
import { WorkflowRepository } from '../../repositories/workflow-repository.js';
import { WorkflowDefinition } from '../../models/types.js';
import { RuleEngineService } from '../../services/rule-engine-service.js';
import { NotificationService } from '../../services/notification-service.js';
import { AuditRepository } from '../../repositories/audit-repository.js';
import { UserRepository } from '../../repositories/user-repository.js';

const taskRepository = new TaskRepository();
const workflowRepository = new WorkflowRepository();
const ruleEngineService = new RuleEngineService();
const notificationService = new NotificationService();
const auditRepository = new AuditRepository();
const userRepository = new UserRepository();

export const approvalActivities = {
  async loadWorkflowDefinition(workflowKey: string) {
    const workflow = await workflowRepository.getDefinitionByKey(workflowKey);
    if (!workflow) {
      throw new Error(`Unknown workflow ${workflowKey}`);
    }
    return workflow.definition as WorkflowDefinition;
  },

  async evaluateRules(input: {
    workflowKey: string;
    payload: Record<string, unknown>;
    definition: WorkflowDefinition;
  }) {
    return ruleEngineService.buildExecutionPlan(input);
  },

  async createApprovalTasks(input: {
    workflowInstanceId: string;
    requestId: string;
    stageKey: string;
    approverIds: string[];
    approverRole?: string;
    escalationAfterHours?: number;
  }) {
    const tasks = [];
    for (const approverId of input.approverIds) {
      const approver = await userRepository.getById(approverId);
      const dueAt = input.escalationAfterHours
        ? new Date(Date.now() + input.escalationAfterHours * 60 * 60 * 1000)
        : null;
      const task = await taskRepository.createTask({
        workflowInstanceId: input.workflowInstanceId,
        requestId: input.requestId,
        stageKey: input.stageKey,
        approverId,
        approverRole: input.approverRole,
        status: 'PENDING',
        metadata: {
          email: approver?.email ?? null
        },
        dueAt
      });
      tasks.push(task);
      await auditRepository.log({
        workflowInstanceId: input.workflowInstanceId,
        approvalTaskId: task.id,
        actorId: approverId,
        action: 'TASK_CREATED',
        details: {
          stageKey: input.stageKey
        }
      });
    }
    return tasks;
  },

  async sendTaskCreatedNotification(input: {
    workflowInstanceId: string;
    approvalTaskId: string;
    approverIds: string[];
    stageKey: string;
  }) {
    const users = await Promise.all(input.approverIds.map((approverId) => userRepository.getById(approverId)));
    const recipients = users.flatMap((user) => (user?.email ? [user.email] : []));

    return notificationService.dispatch({
      workflowInstanceId: input.workflowInstanceId,
      approvalTaskId: input.approvalTaskId,
      channels: ['email', 'webhook'],
      recipients,
      template: 'approval_task_created',
      payload: {
        stageKey: input.stageKey
      }
    });
  },

  async sendReminder(input: {
    workflowInstanceId: string;
    approvalTaskId: string;
    approverId: string;
    stageKey: string;
  }) {
    const approver = await userRepository.getById(input.approverId);
    if (!approver?.email) {
      return [];
    }

    return notificationService.dispatch({
      workflowInstanceId: input.workflowInstanceId,
      approvalTaskId: input.approvalTaskId,
      channels: ['email'],
      recipients: [approver.email],
      template: 'approval_reminder',
      payload: {
        stageKey: input.stageKey
      }
    });
  },

  async resolveTask(input: {
    taskId: string;
    decision: 'APPROVED' | 'REJECTED' | 'ESCALATED';
    comments?: string;
    actorId: string;
    workflowInstanceId: string;
  }) {
    const task = await taskRepository.resolveTask(input.taskId, input.decision, input.comments);
    await auditRepository.log({
      workflowInstanceId: input.workflowInstanceId,
      approvalTaskId: input.taskId,
      actorId: input.actorId,
      action: `TASK_${input.decision}`,
      details: {
        comments: input.comments ?? null
      }
    });
    return task;
  },

  async updateWorkflowStatus(input: {
    workflowInstanceId: string;
    status: string;
    currentStage?: string | null;
  }) {
    return workflowRepository.updateInstanceStatus(input.workflowInstanceId, input.status, input.currentStage);
  },

  async sendCompletionNotification(input: {
    workflowInstanceId: string;
    requesterId: string;
    decision: 'APPROVED' | 'REJECTED';
  }) {
    const requester = await userRepository.getById(input.requesterId);
    if (!requester?.email) {
      return [];
    }

    return notificationService.dispatch({
      workflowInstanceId: input.workflowInstanceId,
      channels: ['email', 'webhook'],
      recipients: [requester.email],
      template: input.decision === 'APPROVED' ? 'workflow_approved' : 'workflow_rejected',
      payload: {
        decision: input.decision
      }
    });
  }
};
