import { useEffect, useState } from 'react';
import { ApprovalTask, getTasks, getWorkflowInstance, WorkflowInstanceDetail } from '../services/api';

const defaultUserId = '00000000-0000-0000-0000-000000000001';

export function TaskHistoryPage() {
  const [tasks, setTasks] = useState<ApprovalTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<ApprovalTask | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<WorkflowInstanceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load(selectTaskId?: string) {
    setLoading(true);
    setError(null);
    try {
      const result = await getTasks(defaultUserId, 'history');
      setTasks(result);
      const nextTask = result.find((task) => task.id === selectTaskId) ?? result[0] ?? null;
      setSelectedTask(nextTask);
      if (nextTask) {
        const detail = await getWorkflowInstance(nextTask.workflow_instance_id);
        setSelectedRequest(detail);
      } else {
        setSelectedRequest(null);
      }
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
      setLoadingDetails(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function openTask(task: ApprovalTask) {
    setSelectedTask(task);
    setLoadingDetails(true);
    try {
      const detail = await getWorkflowInstance(task.workflow_instance_id);
      setSelectedRequest(detail);
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoadingDetails(false);
    }
  }

  function getNodeState(stageKey: string) {
    if (!selectedRequest) {
      return 'upcoming';
    }

    if (selectedRequest.status === 'REJECTED' && selectedRequest.current_stage === stageKey) {
      return 'rejected';
    }

    if (selectedRequest.current_stage === stageKey) {
      return 'current';
    }

    const stageTasks = selectedRequest.tasks.filter((task) => task.stageKey === stageKey);
    if (stageTasks.length > 0 && stageTasks.every((task) => task.status === 'APPROVED')) {
      return 'done';
    }

    return 'upcoming';
  }

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Approval history</p>
          <h2>Past Tasks</h2>
        </div>
        <button onClick={() => void load(selectedTask?.id)}>Refresh</button>
      </header>
      {loading && <p>Loading history...</p>}
      {error && <p>{error}</p>}
      {!loading && !error && tasks.length === 0 && <p>No past tasks found for this user.</p>}
      {!loading && !error && tasks.length > 0 && (
        <div className="request-layout">
          <div className="table-shell">
            <table className="task-table request-table">
              <thead>
                <tr>
                  <th>Task ID</th>
                  <th>Request</th>
                  <th>Stage</th>
                  <th>Status</th>
                  <th>Comments</th>
                  <th>Completed</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => (
                  <tr
                    key={task.id}
                    className={selectedTask?.id === task.id ? 'row-selected' : ''}
                    onClick={() => void openTask(task)}
                  >
                    <td className="mono">{task.id.slice(0, 8)}</td>
                    <td className="mono">{task.request_id.slice(0, 8)}</td>
                    <td>{task.stage_key}</td>
                    <td>
                      <span className={`status-chip status-${task.status.toLowerCase()}`}>{task.status}</span>
                    </td>
                    <td>{task.comments || 'No comment'}</td>
                    <td>{task.completed_at ? new Date(task.completed_at).toLocaleString() : 'Not completed'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-shell">
            <div className="table-title-row">
              <div>
                <p className="eyebrow">Approval path</p>
                <h3>{selectedRequest?.workflow_name ?? 'Select a task'}</h3>
              </div>
            </div>
            {loadingDetails ? (
              <p>Loading task detail...</p>
            ) : selectedRequest ? (
              <div className="stack-grid">
                <div className="request-meta">
                  <p><span className="mono">Request ID</span> {selectedRequest.id}</p>
                  <p><span className="mono">Status</span> {selectedRequest.status}</p>
                  <p><span className="mono">Current Stage</span> {selectedRequest.current_stage ?? 'Not started'}</p>
                  <p><span className="mono">Selected Task</span> {selectedTask?.stage_key}</p>
                </div>
                <div className="flowchart">
                  <div className="flow-node state-done">
                    <span className="eyebrow">Start</span>
                    <strong>Submitted</strong>
                  </div>
                  {selectedRequest.workflow_definition.stages.map((stage) => (
                    <div className="flow-step" key={stage.key}>
                      <div className="flow-connector" />
                      <div className={`flow-node state-${getNodeState(stage.key)}`}>
                        <span className="eyebrow">{stage.approverSource?.value ?? stage.type}</span>
                        <strong>{stage.key}</strong>
                      </div>
                    </div>
                  ))}
                  <div className="flow-step">
                    <div className="flow-connector" />
                    <div
                      className={`flow-node ${
                        selectedRequest.status === 'REJECTED'
                          ? 'state-rejected'
                          : selectedRequest.status === 'COMPLETED'
                            ? 'state-done'
                            : 'state-upcoming'
                      }`}
                    >
                      <span className="eyebrow">Outcome</span>
                      <strong>{selectedRequest.status === 'REJECTED' ? 'Rejected' : 'Completed'}</strong>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p>Select a task to inspect the approval path.</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
