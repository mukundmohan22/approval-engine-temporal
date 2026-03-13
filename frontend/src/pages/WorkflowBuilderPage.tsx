import { FormEvent, useEffect, useState } from 'react';
import { createWorkflow, getWorkflows, WorkflowCreatePayload, WorkflowDefinitionSummary } from '../services/api';

type StageForm = {
  key: string;
  type: 'approval' | 'notification';
  approvalMode: 'ANY' | 'ALL';
  approverType: 'role' | 'user';
  approverValue: string;
};

const starterJson = `{
  "key": "security_review",
  "name": "Security Review",
  "version": 1,
  "definition": {
    "stages": [
      {
        "key": "manager_review",
        "type": "approval",
        "approvalMode": "ANY",
        "approverSource": { "type": "role", "value": "manager" }
      },
      {
        "key": "security_team_review",
        "type": "approval",
        "approvalMode": "ALL",
        "approverSource": { "type": "role", "value": "security" }
      }
    ]
  }
}`;

export function WorkflowBuilderPage() {
  const [workflows, setWorkflows] = useState<WorkflowDefinitionSummary[]>([]);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [jsonPayload, setJsonPayload] = useState(starterJson);
  const [stages, setStages] = useState<StageForm[]>([
    {
      key: 'manager_review',
      type: 'approval',
      approvalMode: 'ANY',
      approverType: 'role',
      approverValue: 'manager'
    }
  ]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadWorkflows() {
    setLoading(true);
    try {
      const result = await getWorkflows();
      setWorkflows(result);
    } catch (error) {
      setFeedback((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadWorkflows();
  }, []);

  function updateStage(index: number, patch: Partial<StageForm>) {
    setStages((current) => current.map((stage, currentIndex) => (currentIndex === index ? { ...stage, ...patch } : stage)));
  }

  function addStage() {
    setStages((current) => [
      ...current,
      {
        key: `stage_${current.length + 1}`,
        type: 'approval',
        approvalMode: 'ANY',
        approverType: 'role',
        approverValue: 'manager'
      }
    ]);
  }

  async function submitWorkflow(payload: WorkflowCreatePayload) {
    setSaving(true);
    setFeedback(null);
    try {
      await createWorkflow(payload);
      setFeedback(`Approval path ${payload.key} created`);
      setName('');
      setKey('');
      await loadWorkflows();
    } catch (error) {
      setFeedback((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function onStructuredSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await submitWorkflow({
      key,
      name,
      version: 1,
      definition: {
        stages: stages.map((stage) => ({
          key: stage.key,
          type: stage.type,
          approvalMode: stage.type === 'approval' ? stage.approvalMode : undefined,
          approverSource:
            stage.type === 'approval'
              ? {
                  type: stage.approverType,
                  value: stage.approverValue
                }
              : undefined
        }))
      }
    });
  }

  async function onImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const payload = JSON.parse(jsonPayload) as WorkflowCreatePayload;
      await submitWorkflow(payload);
    } catch (error) {
      setFeedback((error as Error).message || 'Invalid workflow JSON');
    }
  }

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Approval paths</p>
          <h2>Path Builder</h2>
        </div>
      </header>
      <div className="stack-grid">
        <div className="page-split">
          <form className="submit-form" onSubmit={onStructuredSubmit}>
            <p className="eyebrow">Create path</p>
            <label>
              Workflow Name
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Vendor Onboarding" />
            </label>
            <label>
              Workflow Key
              <input value={key} onChange={(event) => setKey(event.target.value)} placeholder="vendor_onboarding" />
            </label>
            {stages.map((stage, index) => (
              <div className="stage-card" key={`${stage.key}-${index}`}>
                <p className="eyebrow">Stage {index + 1}</p>
                <label>
                  Stage Key
                  <input value={stage.key} onChange={(event) => updateStage(index, { key: event.target.value })} />
                </label>
                <label>
                  Stage Type
                  <select
                    value={stage.type}
                    onChange={(event) => updateStage(index, { type: event.target.value as StageForm['type'] })}
                  >
                    <option value="approval">Approval</option>
                    <option value="notification">Notification</option>
                  </select>
                </label>
                {stage.type === 'approval' && (
                  <>
                    <label>
                      Approval Mode
                      <select
                        value={stage.approvalMode}
                        onChange={(event) =>
                          updateStage(index, { approvalMode: event.target.value as StageForm['approvalMode'] })
                        }
                      >
                        <option value="ANY">Any</option>
                        <option value="ALL">All</option>
                      </select>
                    </label>
                    <label>
                      Approver Type
                      <select
                        value={stage.approverType}
                        onChange={(event) =>
                          updateStage(index, { approverType: event.target.value as StageForm['approverType'] })
                        }
                      >
                        <option value="role">Role</option>
                        <option value="user">User</option>
                      </select>
                    </label>
                    <label>
                      Approver Value
                      <input
                        value={stage.approverValue}
                        onChange={(event) => updateStage(index, { approverValue: event.target.value })}
                        placeholder="manager"
                      />
                    </label>
                  </>
                )}
              </div>
            ))}
            <div className="inline-actions">
              <button className="secondary" onClick={addStage} type="button">
                Add Stage
              </button>
              <button disabled={saving} type="submit">
                Create Path
              </button>
            </div>
          </form>
          <form className="submit-form" onSubmit={onImportSubmit}>
            <p className="eyebrow">Import JSON</p>
            <label>
              Workflow Definition JSON
              <textarea
                className="code-area"
                value={jsonPayload}
                onChange={(event) => setJsonPayload(event.target.value)}
              />
            </label>
            <button disabled={saving} type="submit">
              Import Path
            </button>
          </form>
        </div>
        <div className="table-shell">
          <div className="table-title-row">
            <p className="eyebrow">Available approval paths</p>
            <button className="secondary" onClick={() => void loadWorkflows()}>
              Refresh
            </button>
          </div>
          {feedback && <p className="mono">{feedback}</p>}
          {loading ? (
            <p>Loading approval paths...</p>
          ) : (
            <table className="task-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Key</th>
                  <th>Version</th>
                  <th>Stages</th>
                </tr>
              </thead>
              <tbody>
                {workflows.map((workflow) => (
                  <tr key={workflow.id}>
                    <td>{workflow.name}</td>
                    <td className="mono">{workflow.key}</td>
                    <td>{workflow.version}</td>
                    <td className="mono">
                      {workflow.definition.stages.map((stage) => `${stage.key}:${stage.approverSource?.value ?? stage.type}`).join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </section>
  );
}
