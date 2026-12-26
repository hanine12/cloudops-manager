# API and data model proof

## REST endpoints: 50 (required: 20)

Live documentation: `/api/docs`.

| Method | Path | Who can call it |
|---|---|---|
| GET | `/alerts/rules` | Any logged-in user |
| GET | `/alerts/rules/:id` | Any logged-in user |
| POST | `/alerts/rules` | Admin, DevOps |
| PATCH | `/alerts/rules/:id` | Admin, DevOps |
| DELETE | `/alerts/rules/:id` | Admin |
| GET | `/alerts` | Any logged-in user |
| GET | `/alerts/:id` | Any logged-in user |
| PATCH | `/alerts/:id/resolve` | Admin, DevOps |
| GET | `/applications` | Any logged-in user |
| GET | `/applications/:id` | Any logged-in user |
| POST | `/applications` | Admin, DevOps |
| PATCH | `/applications/:id` | Admin, DevOps |
| DELETE | `/applications/:id` | Admin |
| POST | `/auth/register` | Public |
| POST | `/auth/login` | Public |
| GET | `/auth/me` | Any logged-in user |
| GET | `/dashboard/summary` | Any logged-in user |
| GET | `/environments` | Any logged-in user |
| GET | `/environments/:id` | Any logged-in user |
| POST | `/environments` | Admin, DevOps |
| DELETE | `/environments/:id` | Admin |
| GET | `/health` | Public |
| GET | `/monitoring/servers/:id/metrics` | Any logged-in user |
| GET | `/monitoring/servers/:id/uptime` | Any logged-in user |
| POST | `/monitoring/servers/:id/metrics` | Admin, DevOps |
| GET | `/projects` | Any logged-in user |
| GET | `/projects/:id` | Any logged-in user |
| POST | `/projects` | Admin, DevOps |
| PATCH | `/projects/:id` | Admin, DevOps |
| DELETE | `/projects/:id` | Admin |
| GET | `/servers` | Any logged-in user |
| GET | `/servers/:id` | Any logged-in user |
| POST | `/servers` | Admin, DevOps |
| PATCH | `/servers/:id` | Admin, DevOps |
| DELETE | `/servers/:id` | Admin |
| GET | `/teams` | Any logged-in user |
| GET | `/teams/:id` | Any logged-in user |
| POST | `/teams` | Admin, DevOps |
| PATCH | `/teams/:id` | Admin, DevOps |
| DELETE | `/teams/:id` | Admin |
| POST | `/teams/:id/members` | Admin, DevOps |
| DELETE | `/teams/:id/members/:userId` | Admin, DevOps |
| POST | `/teams/:id/projects` | Admin, DevOps |
| DELETE | `/teams/:id/projects/:projectId` | Admin, DevOps |
| POST | `/users` | Admin |
| GET | `/users` | Admin |
| GET | `/users/options` | Admin, DevOps |
| GET | `/users/:id` | Admin |
| PATCH | `/users/:id` | Admin |
| DELETE | `/users/:id` | Admin |

## Entities: 11 (required: 8)

User, Team, TeamMember, Project, ProjectAssignment, Environment, Server, Application, Metric, AlertRule, Alert

## Relations: 12

| One | Many |
|---|---|
| User | TeamMember |
| Team | TeamMember |
| Project | ProjectAssignment |
| Team | ProjectAssignment |
| Project | Environment |
| Project | Server |
| Server | Application |
| Environment | Application |
| Server | Metric |
| Server | AlertRule |
| AlertRule | Alert |
| Server | Alert |