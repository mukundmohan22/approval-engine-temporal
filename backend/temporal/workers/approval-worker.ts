import { NativeConnection, Worker } from '@temporalio/worker';
import { env } from '../../config/env.js';
import * as activities from '../activities/approval-activities.js';

async function run() {
  const connection = await NativeConnection.connect({
    address: env.TEMPORAL_ADDRESS
  });

  const worker = await Worker.create({
    connection,
    namespace: env.TEMPORAL_NAMESPACE,
    taskQueue: env.TEMPORAL_TASK_QUEUE,
    workflowsPath: new URL('../workflows/approval-workflow.ts', import.meta.url).pathname,
    activities: activities.approvalActivities,
    maxConcurrentActivityTaskExecutions: 200,
    maxConcurrentWorkflowTaskExecutions: 200
  });

  await worker.run();
}

run().catch((error) => {
  console.error('Temporal worker failed', error);
  process.exit(1);
});
