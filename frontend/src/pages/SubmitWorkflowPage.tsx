import { FormEvent, useState } from 'react';
import { startWorkflow } from '../services/api';

const defaultRequesterId = '00000000-0000-0000-0000-000000000002';

export function SubmitWorkflowPage() {
  const [amount, setAmount] = useState('25000');
  const [department, setDepartment] = useState('engineering');
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setResult(null);

    try {
      const response = await startWorkflow({
        workflowKey: 'purchase_approval',
        requesterId: defaultRequesterId,
        payload: {
          amount: Number(amount),
          department,
          submittedAt: new Date().toISOString(),
          currency: 'USD'
        }
      });
      setResult(`Workflow started: ${response.instanceId}`);
    } catch (error) {
      setResult((error as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Workflow submission UI</p>
          <h2>Create Request</h2>
        </div>
      </header>
      <form className="submit-form" onSubmit={onSubmit}>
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
      {result && <p className="mono">{result}</p>}
    </section>
  );
}
