import { FormEvent, useEffect, useState } from 'react';
import {
  getWorkflowInstance,
  getWorkflowInstances,
  getWorkflows,
  startWorkflow,
  WorkflowDefinitionSummary,
  WorkflowInstanceDetail,
  WorkflowInstanceSummary
} from '../services/api';

const defaultRequesterId = '00000000-0000-0000-0000-000000000002';

export function SubmitWorkflowPage() {
  const [workflows, setWorkflows] = useState<WorkflowDefinitionSummary[]>([]);
  const [requests, setRequests] = useState<WorkflowInstanceSummary[]>([]);
  const [selectedRequest, setSelectedRequest] = useState<WorkflowInstanceDetail | null>(null);
  const [workflowKey, setWorkflowKey] = useState('purchase_approval');
  const [amount, setAmount] = useState('25000');
  const [department, setDepartment] = useState('engineering');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingWorkflows, setLoadingWorkflows] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);

  useEffect(() => {
    async function loadInitial() {
      setLoadingWorkflows(true);
      setLoadingRequests(true);
      try {
        const [workflowList, requestList] = await Promise.all([
          getWorkflows(),
          getWorkflowInstances(defaultRequesterId, 'active')
        ]);
        setWorkflows(workflowList);
        setRequests(requestList);
        if (workflowList.length > 0) {
          setWorkflowKey(workflowList[0].key);
        }
        if (requestList.length > 0) {
          const detail = await getWorkflowInstance(requestList[0].id);
          setSelectedRequest(detail);
        }
      } catch (error) {
        setResult((error as Error).message);
      } finally {
        setLoadingWorkflows(false);
        setLoadingRequests(false);
      }
    }

    void loadInitial();
  }, []);

  async function loadRequests(selectRequestId?: string) {
    setLoadingRequests(true);
    try {
      const requestList = await getWorkflowInstances(defaultRequesterId, 'active');
      setRequests(requestList);
      const targetId = selectRequestId ?? selectedRequest?.id ?? requestList[0]?.id;
      if (targetId) {
        const detail = await getWorkflowInstance(targetId);
        setSelectedRequest(detail);
      } else {
        setSelectedRequest(null);
      }
    } catch (error) {
      setResult((error as Error).message);
    } finally {
      setLoadingRequests(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const response = await startWorkflow({
        workflowKey,
        requesterId: defaultRequesterId,
        payload: {
          amount: Number(amount),
          department,
          submittedAt: new Date().toISOString(),
          currency: 'USD'
        }
      });
      setResult(`Workflow started: ${response.instanceId}`);
      await loadRequests(response.instanceId);
    } catch (error) {
      setResult((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function openRequest(requestId: string) {
    setLoadingRequests(true);
    try {
      const detail = await getWorkflowInstance(requestId);
      setSelectedRequest(detail);
    } catch (error) {
      setResult((error as Error).message);
    } finally {
      setLoadingRequests(false);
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
          <p className="eyebrow">Workflow submission UI</p>
          <h2>Create Request</h2>
        </div>
      </header>
      <div className="request-layout">
        <div className="stack-grid">
          <form className="submit-form" onSubmit={onSubmit}>
            <label>
              Approval Flow
              <select value={workflowKey} onChange={(event) => setWorkflowKey(event.target.value)} disabled={loadingWorkflows}>
                {workflows.map((workflow) => (
                  <option key={workflow.id} value={workflow.key}>
                    {workflow.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Amount
              <input value={amount} type="number" onChange={(event) => setAmount(event.target.value)} />
            </label>
            <label>
              Department
              <input value={department} onChange={(event) => setDepartment(event.target.value)} />
            </label>
            <button disabled={loading} type="submit">
              Start Workflow
            </button>
          </form>
          <div className="table-shell">
            <div className="table-title-row">
              <p className="eyebrow">Pending requests</p>
              <button className="secondary" onClick={() => void loadRequests()}>
                Refresh
              </button>
            </div>
            {loadingRequests ? (
              <p>Loading requests...</p>
            ) : requests.length === 0 ? (
              <p>No active requests.</p>
            ) : (
              <table className="task-table request-table">
                <thead>
                  <tr>
                    <th>Flow</th>
                    <th>Status</th>
                    <th>Current Stage</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr
                      key={request.id}
                      className={selectedRequest?.id === request.id ? 'row-selected' : ''}
                      onClick={() => void openRequest(request.id)}
                    >
                      <td>{request.workflow_name}</td>
                      <td>{request.status}</td>
                      <td>{request.current_stage ?? 'Not started'}</td>
                      <td>{String(request.request_payload.amount ?? '')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <div className="table-shell">
          <div className="table-title-row">
            <div>
              <p className="eyebrow">Request detail</p>
              <h3>{selectedRequest?.workflow_name ?? 'Select a request'}</h3>
            </div>
          </div>
          {selectedRequest ? (
            <div className="stack-grid">
              <div className="request-meta">
                <p><span className="mono">Request ID</span> {selectedRequest.id}</p>
                <p><span className="mono">Status</span> {selectedRequest.status}</p>
                <p><span className="mono">Current Stage</span> {selectedRequest.current_stage ?? 'Not started'}</p>
                <p><span className="mono">Payload</span> {JSON.stringify(selectedRequest.request_payload)}</p>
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
            <p>Select a pending request to inspect its path.</p>
          )}
        </div>
      </div>
      {result && <p className="mono">{result}</p>}
    </section>
  );
}
