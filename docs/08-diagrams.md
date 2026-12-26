# Diagrams

## Use cases

```mermaid
flowchart LR
  V[Viewer] --> R((Read dashboard, lists and details))
  D[DevOps] --> R
  D --> W((Create and edit resources))
  D --> Q((Manage alert rules and resolve incidents))
  A[Admin] --> R
  A --> W
  A --> Q
  A --> X((Delete resources))
  A --> U((Manage users))
```

## Data model

```mermaid
erDiagram
  User ||--o{ TeamMember : has
  Team ||--o{ TeamMember : has
  Project ||--o{ ProjectAssignment : has
  Team ||--o{ ProjectAssignment : has
  Project ||--o{ Environment : has
  Project ||--o{ Server : has
  Server ||--o{ Application : has
  Environment ||--o{ Application : has
  Server ||--o{ Metric : has
  Server ||--o{ AlertRule : has
  AlertRule ||--o{ Alert : has
  Server ||--o{ Alert : has
```

## Sequence: login

```mermaid
sequenceDiagram
  actor U as User
  participant W as Web (Next.js)
  participant A as API (NestJS)
  participant DB as PostgreSQL
  U->>W: Email and password
  W->>A: POST /auth/login
  A->>DB: Find the user by email
  DB-->>A: User and password hash
  alt Password matches (bcrypt)
    A-->>W: JWT and user
    W-->>U: Open the dashboard
  else Wrong email or password
    A-->>W: 401 Invalid credentials
    W-->>U: Show the error
  end
```

## Sequence: alert

```mermaid
sequenceDiagram
  participant S as Scheduler or DevOps
  participant M as Monitoring service
  participant DB as PostgreSQL
  participant W as Web (Next.js)
  S->>M: New CPU and RAM sample
  M->>DB: Save the metric
  M->>DB: Read the rules and open incidents
  opt Value strictly above a threshold, no open incident for that rule
    M->>DB: Create an OPEN incident
  end
  W->>M: Read incidents (GET /alerts)
  M-->>W: Incident list
```