import { FormEvent, useEffect, useState } from 'react';
import { ApprovalRule, createRule, getRules, getWorkflows, WorkflowDefinitionSummary } from '../services/api';

type ActionType = 'AUTO_APPROVE' | 'ADD_STAGE' | 'ESCALATE' | 'PARALLEL_STAGE';

const defaultWorkflowKey = 'purchase_approval';

export function RuleBuilderPage() {
  const [workflows, setWorkflows] = useState<WorkflowDefinitionSummary[]>([]);
  const [workflowKey, setWorkflowKey] = useState(defaultWorkflowKey);
  const [rules, setRules] = useState<ApprovalRule[]>([]);
  const [priority, setPriority] = useState('40');
  const [conditionExpression, setConditionExpression] = useState('amount >= 20000');
  const [actionType, setActionType] = useState<ActionType>('ADD_STAGE');
  const [stageKey, setStageKey] = useState('manager_review');
  const [approver, setApprover] = useState('manager');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const selectedWorkflow = workflows.find((workflow) => workflow.key === workflowKey);
  const availableStages = selectedWorkflow?.definition.stages ?? [];

  async function loadAll(nextWorkflowKey?: string) {
    setLoading(true);
    setFeedback(null);
    try {
      const workflowList = workflows.length > 0 ? workflows : await getWorkflows();
      setWorkflows(workflowList);
      const resolvedWorkflowKey = nextWorkflowKey ?? workflowKey ?? workflowList[0]?.key ?? defaultWorkflowKey;
      if (resolvedWorkflowKey) {
        setWorkflowKey(resolvedWorkflowKey);
        const ruleList = await getRules(resolvedWorkflowKey);
        setRules(ruleList);
      }
    } catch (error) {
      setFeedback((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleWorkflowChange(nextWorkflowKey: string) {
    setWorkflowKey(nextWorkflowKey);
    const nextWorkflow = workflows.find((workflow) => workflow.key === nextWorkflowKey);
    if (nextWorkflow?.definition.stages[0]?.key) {
      setStageKey(nextWorkflow.definition.stages[0].key);
    }
    await loadAll(nextWorkflowKey);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const actionConfig =
      actionType === 'AUTO_APPROVE'
        ? { reason: 'Configured in rule builder' }
        : { stageKey, approver };

    try {
      await createRule({
        workflowKey,
        priority: Number(priority),
        conditionExpression,
        actionType,
        actionConfig
      });
      setFeedback('Rule created');
      await loadAll(workflowKey);
    } catch (error) {
      setFeedback((error as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Approval rules</p>
          <h2>Rule Builder</h2>
          <p>Rules attach to an existing approval path. Create or import paths from the Approval Paths page.</p>
        </div>
      </header>
      <div className="page-split">
        <form className="submit-form" onSubmit={onSubmit}>
          <label>
            Approval Flow
            <select value={workflowKey} onChange={(event) => void handleWorkflowChange(event.target.value)}>
              {workflows.map((workflow) => (
                <option key={workflow.id} value={workflow.key}>
                  {workflow.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <input value={priority} type="number" onChange={(event) => setPriority(event.target.value)} />
          </label>
          <label>
            Condition Expression
            <input
              value={conditionExpression}
              onChange={(event) => setConditionExpression(event.target.value)}
              placeholder="amount >= 20000"
            />
          </label>
          <label>
            Action Type
            <select value={actionType} onChange={(event) => setActionType(event.target.value as ActionType)}>
              <option value="AUTO_APPROVE">Auto Approve</option>
              <option value="ADD_STAGE">Add Stage</option>
              <option value="PARALLEL_STAGE">Parallel Stage</option>
              <option value="ESCALATE">Escalate</option>
            </select>
          </label>
          {actionType !== 'AUTO_APPROVE' && (
            <>
              <label>
                Stage
                <select value={stageKey} onChange={(event) => setStageKey(event.target.value)}>
                  {availableStages.map((stage) => (
                    <option key={stage.key} value={stage.key}>
                      {stage.key}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Approver Role
                <input value={approver} onChange={(event) => setApprover(event.target.value)} />
              </label>
            </>
          )}
          <button disabled={submitting} type="submit">
            Save Rule
          </button>
          {feedback && <p className="mono">{feedback}</p>}
        </form>
        <div className="table-shell">
          <div className="table-title-row">
            <p className="eyebrow">Configured rules</p>
            <button className="secondary" onClick={() => void loadAll(workflowKey)}>
              Refresh
            </button>
          </div>
          {loading ? (
            <p>Loading rules...</p>
          ) : (
            <table className="task-table">
              <thead>
                <tr>
                  <th>Priority</th>
                  <th>Condition</th>
                  <th>Action</th>
                  <th>Config</th>
                </tr>
              </thead>
              <tbody>
                {rules.map((rule) => (
                  <tr key={rule.id}>
                    <td>{rule.priority}</td>
                    <td className="mono">{rule.condition_expression}</td>
                    <td>{rule.action_type}</td>
                    <td className="mono">{JSON.stringify(rule.action_config)}</td>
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
