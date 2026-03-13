import { useState } from 'react';
import { ApprovalTask, submitDecision } from '../services/api';

interface Props {
  task: ApprovalTask;
  currentUserId: string;
  onAction: () => void;
}

export function TaskCard({ task, currentUserId, onAction }: Props) {
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  async function act(path: 'approve' | 'reject') {
    setLoading(true);
    try {
      await submitDecision(path, {
        taskId: task.id,
        actorId: currentUserId,
        comments: comment
      });
      onAction();
    } finally {
      setLoading(false);
    }
  }

  return (
    <article className="task-card">
      <div className="task-head">
        <div>
          <p className="mono">{task.stage_key}</p>
          <h3>{task.status}</h3>
        </div>
        <span className="pill">Pending human action</span>
      </div>
      <p>Created {new Date(task.created_at).toLocaleString()}</p>
      <p className="mono">Approver {task.approver_role ?? task.approver_id}</p>
      <textarea
        placeholder="Optional approval comment"
        value={comment}
        onChange={(event) => setComment(event.target.value)}
      />
      <div className="actions">
        <button disabled={loading} onClick={() => act('approve')}>
          Approve
        </button>
        <button className="secondary" disabled={loading} onClick={() => act('reject')}>
          Reject
        </button>
      </div>
    </article>
  );
}
