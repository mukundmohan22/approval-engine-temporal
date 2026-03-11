# Approval Workflow Architecture

```mermaid
flowchart LR
    U[Requester / Approver] --> FE[React Web App]
    FE --> API[Express REST API]
    API --> PG[(PostgreSQL)]
    API --> TC[Temporal Client]
    TC --> TS[Temporal Server]
    TS --> W[Temporal Workers]
    W --> ACT[Activities]
    ACT --> PG
    ACT --> REDIS[(Redis Cache)]
    ACT --> NOTIF[Email / Webhook / Push Adapter]
    W --> WF[Approval Workflow]
    WF --> SIG[Approval Signals]
    FE --> SIGAPI[Approve / Reject API]
    SIGAPI --> TC
    PG --> AUDIT[Audit Logs]
    WF --> AI[Future AI Decision Service]
```

## Components

- React frontend for request submission, approval inbox, and workflow visibility.
- Express API for workflow start, approval actions, task queries, and workflow state reads.
- PostgreSQL as the source of truth for workflow definitions, instances, rules, tasks, notifications, and audit logs.
- Temporal workflows for long-running orchestration, signals, reminders, escalation hooks, and retries.
- Activity layer for rule evaluation, task creation, notifications, audit, and future adapters such as AI scoring.
- Redis reserved for hot task caches, rate-limited notification fan-out, and eventual idempotency assist.

## Production Notes

- Temporal handles durable timers, worker restarts, and month-long approval waits without holding HTTP state.
- Workers scale horizontally on the shared `approval-task-queue`.
- Workflow definitions and rules are data-driven, so adding approval logic does not require changing workflow code.
- AI integration belongs behind activities so deterministic Temporal workflow code remains isolated from non-deterministic models.
