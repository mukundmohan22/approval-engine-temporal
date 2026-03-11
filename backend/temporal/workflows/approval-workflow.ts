import {
  condition,
  defineSignal,
  proxyActivities,
  setHandler,
  sleep
} from '@temporalio/workflow';
import type { approvalActivities } from '../activities/approval-activities.js';
import { ApprovalSignalPayload, WorkflowExecutionPlan } from '../../models/types.js';

const {
  loadWorkflowDefinition,
  evaluateRules,
  createApprovalTasks,
  sendTaskCreatedNotification,
  sendReminder,
  resolveTask,
  updateWorkflowStatus,
  sendCompletionNotification
} = proxyActivities<typeof approvalActivities>({
  startToCloseTimeout: '2 minutes',
  retry: {
    maximumAttempts: 5
  }
});

export const approvalDecisionSignal = defineSignal<[ApprovalSignalPayload]>('approvalDecision');

export async function approvalWorkflow(input: {
  workflowId: string;
  workflowKey: string;
  requesterId: string;
  payload: Record<string, unknown>;
}) {
  const pendingDecisions = new Map<string, ApprovalSignalPayload>();

  setHandler(approvalDecisionSignal, async (signal) => {
    pendingDecisions.set(signal.taskId, signal);
  });

  const workflowInstanceId = String(input.payload.instanceId);
  await updateWorkflowStatus({
    workflowInstanceId,
    status: 'IN_PROGRESS',
    currentStage: null
  });

  const definition = await loadWorkflowDefinition(input.workflowKey);
  const plan = (await evaluateRules({
    workflowKey: input.workflowKey,
    payload: input.payload,
    definition
  })) as WorkflowExecutionPlan;

  if (plan.autoApproved || plan.stages.length === 0) {
    await updateWorkflowStatus({
      workflowInstanceId,
      status: 'COMPLETED',
      currentStage: 'AUTO_APPROVED'
    });
    await sendCompletionNotification({
      workflowInstanceId,
      requesterId: input.requesterId,
      decision: 'APPROVED'
    });
    return {
      status: 'AUTO_APPROVED'
    };
  }

  for (const stage of plan.stages) {
    await updateWorkflowStatus({
      workflowInstanceId,
      status: 'IN_PROGRESS',
      currentStage: stage.stageKey
    });

    const tasks = await createApprovalTasks({
      workflowInstanceId,
      requestId: workflowInstanceId,
      stageKey: stage.stageKey,
      approverIds: stage.approvers,
      escalationAfterHours: stage.escalationAfterHours
    });

    for (const task of tasks) {
      await sendTaskCreatedNotification({
        workflowInstanceId,
        approvalTaskId: task.id,
        approverIds: [task.approver_id],
        stageKey: stage.stageKey
      });
    }

    const approvedTasks = new Set<string>();
    let rejected = false;

    while (!rejected) {
      await Promise.race([
        condition(() => {
          if (stage.approvalMode === 'ANY') {
            return tasks.some((task) => {
              const signal = pendingDecisions.get(task.id);
              return signal?.decision === 'APPROVED' || signal?.decision === 'REJECTED';
            });
          }
          return tasks.every((task) => {
            const signal = pendingDecisions.get(task.id);
            return signal?.decision === 'APPROVED' || signal?.decision === 'REJECTED';
          });
        }),
        sleep(`${stage.reminderEveryHours ?? 8}h`)
      ]);

      for (const task of tasks) {
        const decision = pendingDecisions.get(task.id);
          if (!decision) {
            await sendReminder({
              workflowInstanceId,
              approvalTaskId: task.id,
              approverId: String(task.approver_id),
              stageKey: stage.stageKey
            }).catch(() => undefined);
            continue;
          }

        pendingDecisions.delete(task.id);
        await resolveTask({
          taskId: task.id,
          decision: decision.decision,
          comments: decision.comments,
          actorId: decision.actorId,
          workflowInstanceId
        });

        if (decision.decision === 'REJECTED') {
          rejected = true;
          break;
        }

        approvedTasks.add(task.id);

        if (stage.approvalMode === 'ANY' && approvedTasks.size > 0) {
          break;
        }
      }

      if (stage.approvalMode === 'ANY' && approvedTasks.size > 0) {
        break;
      }

      if (stage.approvalMode === 'ALL' && approvedTasks.size === tasks.length) {
        break;
      }
    }

    if (rejected) {
      await updateWorkflowStatus({
        workflowInstanceId,
        status: 'REJECTED',
        currentStage: stage.stageKey
      });
      await sendCompletionNotification({
        workflowInstanceId,
        requesterId: input.requesterId,
        decision: 'REJECTED'
      });
      return {
        status: 'REJECTED',
        rejectedAtStage: stage.stageKey
      };
    }
  }

  await updateWorkflowStatus({
    workflowInstanceId,
    status: 'COMPLETED',
    currentStage: 'COMPLETED'
  });
  await sendCompletionNotification({
    workflowInstanceId,
    requesterId: input.requesterId,
    decision: 'APPROVED'
  });

  return {
    status: 'APPROVED'
  };
}
