import { useEffect, useState } from 'react';
import { ApprovalTask, getTasks, getUsers, UserRecord } from '../services/api';
import { TaskCard } from '../components/TaskCard';

const approverRoles = ['manager', 'finance'] as const;

export function DashboardPage() {
  const [tasks, setTasks] = useState<ApprovalTask[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [selectedRole, setSelectedRole] = useState<(typeof approverRoles)[number]>('manager');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    if (!selectedUserId) {
      setTasks([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await getTasks(selectedUserId);
      setTasks(result);
    } catch (loadError) {
      setError((loadError as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    async function loadUsers() {
      setLoading(true);
      try {
        const result = await getUsers(selectedRole);
        setUsers(result);
        setSelectedUserId(result[0]?.id ?? '');
      } catch (loadError) {
        setError((loadError as Error).message);
      } finally {
        setLoading(false);
      }
    }

    void loadUsers();
  }, [selectedRole]);

  useEffect(() => {
    void load();
  }, [selectedUserId]);

  return (
    <section>
      <header className="page-head">
        <div>
          <p className="eyebrow">Approval task management</p>
          <h2>Inbox</h2>
        </div>
        <button onClick={() => void load()}>Refresh</button>
      </header>
      <div className="filter-row">
        <label>
          Role
          <select value={selectedRole} onChange={(event) => setSelectedRole(event.target.value as (typeof approverRoles)[number])}>
            {approverRoles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </select>
        </label>
        <label>
          Approver
          <select value={selectedUserId} onChange={(event) => setSelectedUserId(event.target.value)}>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        </label>
      </div>
      {loading && <p>Loading tasks...</p>}
      {error && <p>{error}</p>}
      <div className="task-grid">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} currentUserId={selectedUserId} onAction={load} />
        ))}
      </div>
    </section>
  );
}
