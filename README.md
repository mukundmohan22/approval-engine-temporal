# Temporal Approval Workflow Application

Production-oriented approval workflow system using open source components only:

- Backend: Node.js, Express, Temporal, PostgreSQL, optional Redis
- Frontend: React + Vite
- Orchestration: Temporal workflows, activities, and workers
- Extensibility: rule-driven stages, notification adapters, future AI activity integration

## Project Structure

```text
/backend
  /config
  /controllers
  /db
  /models
  /repositories
  /routes
  /services
  /temporal
    /activities
    /workers
    /workflows
  /src
/frontend
  /src
    /components
    /pages
    /services
/docs
```

## Example Workflow Configuration

```json
{
  "workflow": "purchase_approval",
  "rules": [
    {
      "condition": "amount < 10000",
      "action": "auto_approve"
    },
    {
      "condition": "amount >= 10000",
      "approver": "manager"
    },
    {
      "condition": "amount >= 100000",
      "approver": "finance"
    }
  ]
}
```

## Dynamic Approval Flow

1. Requester submits a request through `POST /api/workflow/start`.
2. API persists the instance and starts a Temporal workflow.
3. Workflow loads definition and evaluates database-backed rules.
4. Activities create approval tasks and send notifications.
5. Human approvers act through `POST /api/approval/approve` or `POST /api/approval/reject`.
6. API signals the Temporal workflow.
7. Temporal advances, escalates, reminds, or completes the process.
8. Every action is recorded in `audit_logs`.

## REST API

- `POST /api/workflow/start`
- `POST /api/approval/approve`
- `POST /api/approval/reject`
- `GET /api/workflow/:id`
- `GET /api/tasks?userId=<uuid>`

## Temporal Components

- Workflow: [approval-workflow.ts](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/backend/temporal/workflows/approval-workflow.ts)
- Activities: [approval-activities.ts](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/backend/temporal/activities/approval-activities.ts)
- Worker: [approval-worker.ts](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/backend/temporal/workers/approval-worker.ts)
- Database schema: [schema.sql](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/backend/db/schema.sql)
- Architecture: [architecture.md](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/docs/architecture.md)

## Run

### Prerequisites

- Docker Desktop installed
- Docker daemon running

Verify Docker before starting:

```bash
docker info
```

### Start Everything

From the project root:

```bash
cd "/Users/mukundmohan/iCloud Drive (Archive)/Documents/Developer/approval-engine"
docker compose up --build
```

This single command:

- starts PostgreSQL, Redis, Temporal, Temporal UI, backend, and frontend
- builds the backend and frontend images
- waits for PostgreSQL and Temporal inside the backend container
- applies [schema.sql](/Users/mukundmohan/iCloud%20Drive%20%28Archive%29/Documents/Developer/approval-engine/backend/db/schema.sql) automatically
- starts the Express API and Temporal worker inside the same backend container

### Docker Watch

For development with automatic container updates on file change:

```bash
cd "/Users/mukundmohan/iCloud Drive (Archive)/Documents/Developer/approval-engine"
docker compose up --build
docker compose watch
```

Watch behavior:

- backend source files are synced into the running container and picked up by the in-container `tsx watch` process
- backend dependency or Dockerfile changes trigger a backend image rebuild
- frontend source and config changes trigger a frontend image rebuild because the frontend is served as static files through Nginx

### Service Endpoints

- Frontend: `http://localhost:3000`
- Backend health: `http://localhost:4000/health`
- Temporal UI: `http://localhost:8080`
- PostgreSQL: `localhost:5432`
- Redis: `localhost:6379`
- Temporal gRPC: `localhost:7233`

### Verify Startup

In a separate terminal:

```bash
cd "/Users/mukundmohan/iCloud Drive (Archive)/Documents/Developer/approval-engine"
docker compose ps
curl http://localhost:4000/health
```

Expected health response:

```json
{"status":"ok"}
```

### Test the Application

Open the frontend:

```text
http://localhost:3000
```

Use the seeded demo flow:

- requester user id: `00000000-0000-0000-0000-000000000002`
- manager user id: `00000000-0000-0000-0000-000000000001`
- finance user id: `00000000-0000-0000-0000-000000000003`

Rule behavior:

- amount `< 10000` => auto-approved
- amount `>= 10000` => manager approval
- amount `>= 100000` => finance approval added

### API Test Commands

Start a workflow:

```bash
curl -X POST http://localhost:4000/api/workflow/start \
  -H "Content-Type: application/json" \
  -d '{
    "workflowKey": "purchase_approval",
    "requesterId": "00000000-0000-0000-0000-000000000002",
    "payload": {
      "amount": 25000,
      "department": "engineering",
      "currency": "USD"
    }
  }'
```

List manager tasks:

```bash
curl "http://localhost:4000/api/tasks?userId=00000000-0000-0000-0000-000000000001"
```

Approve a task:

```bash
curl -X POST http://localhost:4000/api/approval/approve \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "PUT_TASK_ID_HERE",
    "actorId": "00000000-0000-0000-0000-000000000001",
    "comments": "Approved by manager"
  }'
```

Reject a task:

```bash
curl -X POST http://localhost:4000/api/approval/reject \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "PUT_TASK_ID_HERE",
    "actorId": "00000000-0000-0000-0000-000000000001",
    "comments": "Rejected by manager"
  }'
```

Read a workflow instance:

```bash
curl http://localhost:4000/api/workflow/PUT_INSTANCE_ID_HERE
```

### Logs and Troubleshooting

Show all container statuses:

```bash
docker compose ps
```

Follow logs for the full stack:

```bash
docker compose logs -f
```

Backend logs only:

```bash
docker compose logs -f backend
```

Temporal logs only:

```bash
docker compose logs -f temporal
```

If startup fails because Docker is unavailable, start Docker Desktop and rerun `docker compose up --build`.

### Stop Everything

Stop containers:

```bash
docker compose down
```

Stop containers and remove database volume:

```bash
docker compose down -v
```

completed ones.
docker compose exec postgres psql -U postgres -d approval_engine
select id, stage_key, approver_id, status, comments, completed_at
from approval_tasks
order by created_at desc;
