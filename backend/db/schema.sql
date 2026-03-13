CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(100) NOT NULL,
  manager_id UUID REFERENCES users(id),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS workflows (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(120) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  definition JSONB NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_key VARCHAR(120) NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  condition_expression TEXT NOT NULL,
  action_type VARCHAR(80) NOT NULL,
  action_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DELETE FROM rules r
USING rules duplicate
WHERE r.ctid < duplicate.ctid
  AND r.workflow_key = duplicate.workflow_key
  AND r.priority = duplicate.priority
  AND r.condition_expression = duplicate.condition_expression
  AND r.action_type = duplicate.action_type
  AND r.action_config = duplicate.action_config;

CREATE UNIQUE INDEX IF NOT EXISTS idx_rules_unique_definition
  ON rules (workflow_key, priority, condition_expression, action_type, action_config);

CREATE TABLE IF NOT EXISTS workflow_instances (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_id UUID REFERENCES workflows(id),
  workflow_key VARCHAR(120) NOT NULL,
  temporal_workflow_id VARCHAR(255) UNIQUE NOT NULL,
  temporal_run_id VARCHAR(255),
  requester_id UUID REFERENCES users(id),
  status VARCHAR(50) NOT NULL,
  current_stage VARCHAR(120),
  request_payload JSONB NOT NULL,
  evaluated_plan JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS approval_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_instance_id UUID NOT NULL REFERENCES workflow_instances(id),
  request_id UUID NOT NULL REFERENCES workflow_instances(id),
  stage_key VARCHAR(120) NOT NULL,
  approver_id UUID REFERENCES users(id),
  approver_role VARCHAR(100),
  status VARCHAR(20) NOT NULL,
  comments TEXT,
  due_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_approval_tasks_assignee_status
  ON approval_tasks (approver_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_instance_id UUID REFERENCES workflow_instances(id),
  approval_task_id UUID REFERENCES approval_tasks(id),
  channel VARCHAR(30) NOT NULL,
  recipient VARCHAR(255) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  workflow_instance_id UUID REFERENCES workflow_instances(id),
  approval_task_id UUID REFERENCES approval_tasks(id),
  actor_id UUID REFERENCES users(id),
  action VARCHAR(100) NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO users (id, email, name, role)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'manager@example.com', 'Manager One', 'manager'),
  ('00000000-0000-0000-0000-000000000002', 'requester@example.com', 'Requester One', 'employee'),
  ('00000000-0000-0000-0000-000000000003', 'finance@example.com', 'Finance One', 'finance')
ON CONFLICT (id) DO NOTHING;

INSERT INTO workflows (key, name, version, definition)
VALUES (
  'purchase_approval',
  'Purchase Approval',
  1,
  '{
    "stages": [
      { "key": "manager_review", "type": "approval", "approvalMode": "ANY", "approverSource": { "type": "role", "value": "manager" } },
      { "key": "finance_review", "type": "approval", "approvalMode": "ANY", "approverSource": { "type": "role", "value": "finance" } }
    ]
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO workflows (key, name, version, definition)
VALUES (
  'travel_approval',
  'Travel Approval',
  1,
  '{
    "stages": [
      { "key": "manager_review", "type": "approval", "approvalMode": "ANY", "approverSource": { "type": "role", "value": "manager" } },
      { "key": "finance_review", "type": "approval", "approvalMode": "ANY", "approverSource": { "type": "role", "value": "finance" } }
    ]
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO rules (workflow_key, priority, condition_expression, action_type, action_config)
VALUES
  ('purchase_approval', 10, 'amount < 10000', 'AUTO_APPROVE', '{"reason":"Below manager threshold"}'::jsonb),
  ('purchase_approval', 20, 'amount >= 10000', 'ADD_STAGE', '{"stageKey":"manager_review","approver":"manager"}'::jsonb),
  ('purchase_approval', 30, 'amount >= 100000', 'ADD_STAGE', '{"stageKey":"finance_review","approver":"finance"}'::jsonb)
ON CONFLICT (workflow_key, priority, condition_expression, action_type, action_config) DO NOTHING;

INSERT INTO rules (workflow_key, priority, condition_expression, action_type, action_config)
VALUES
  ('travel_approval', 10, 'amount < 5000', 'ADD_STAGE', '{"stageKey":"manager_review","approver":"manager"}'::jsonb),
  ('travel_approval', 20, 'amount >= 5000', 'ADD_STAGE', '{"stageKey":"manager_review","approver":"manager"}'::jsonb),
  ('travel_approval', 30, 'amount >= 15000', 'ADD_STAGE', '{"stageKey":"finance_review","approver":"finance"}'::jsonb)
ON CONFLICT (workflow_key, priority, condition_expression, action_type, action_config) DO NOTHING;
