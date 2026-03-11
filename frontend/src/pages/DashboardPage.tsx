import { useEffect, useState } from 'react';
import { getTasks, ApprovalTask } from '../services/api';
import { TaskCard } from '../components/TaskCard';

const defaultUserId = '00000000-0000-0000-0000-000000000001';

export function DashboardPage() {
  const [tasks, setTasks] = useState<ApprovalTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await getTasks(defaultUserId);
      setTasks(result);
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Approval task management</p>
          <h2>Inbox</h2>
        </div>
        <button onClick={() => void load()}>Refresh</button>
      </header>
      {loading && <p>Loading tasks...</p>}
      {error && <p>{error}</p>}
      <div className="task-grid">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} currentUserId={defaultUserId} onAction={load} />
        ))}
      </div>
    </section>
  );
}
