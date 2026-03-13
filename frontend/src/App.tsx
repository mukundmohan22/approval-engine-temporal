import { NavLink, Route, Routes } from 'react-router-dom';
import { DashboardPage } from './pages/DashboardPage';
import { SubmitWorkflowPage } from './pages/SubmitWorkflowPage';
import { TaskHistoryPage } from './pages/TaskHistoryPage';
import { RuleBuilderPage } from './pages/RuleBuilderPage';
import { WorkflowBuilderPage } from './pages/WorkflowBuilderPage';

export function App() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Temporal approval engine</p>
          <h1>Control Plane</h1>
          <p className="lead">
            Human approvals, dynamic rules, escalation, and future AI decision support.
          </p>
        </div>
        <nav className="nav">
          <NavLink to="/">Approvals</NavLink>
          <NavLink to="/history">Task History</NavLink>
          <NavLink to="/workflows">Approval Paths</NavLink>
          <NavLink to="/rules">Approval Rules</NavLink>
          <NavLink to="/submit">Submit Request</NavLink>
        </nav>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/history" element={<TaskHistoryPage />} />
          <Route path="/workflows" element={<WorkflowBuilderPage />} />
          <Route path="/rules" element={<RuleBuilderPage />} />
          <Route path="/submit" element={<SubmitWorkflowPage />} />
        </Routes>
      </main>
    </div>
  );
}
