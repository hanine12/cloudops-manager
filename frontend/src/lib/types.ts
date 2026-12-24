import type { Role } from './auth';

export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';
export type ServerStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';
export type AppStatus = 'RUNNING' | 'STOPPED' | 'FAILED';
export type EnvName = 'DEV' | 'STAGING' | 'PROD';

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Shape returned by every paginated list of the API.
export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  _count: { servers: number; environments: number };
}

export interface Server {
  id: number;
  name: string;
  provider: string;
  region: string;
  cpu: number;
  ram: number;
  storage: number;
  ip: string;
  status: ServerStatus;
  createdAt: string;
  projectId: number;
  project: { id: number; name: string };
  _count: { applications: number };
}

export interface Environment {
  id: number;
  name: EnvName;
  projectId: number;
  project: { id: number; name: string };
  _count: { applications: number };
}

export interface Application {
  id: number;
  name: string;
  version: string;
  status: AppStatus;
  createdAt: string;
  serverId: number;
  environmentId: number;
  server: { id: number; name: string; project: { id: number; name: string } };
  environment: { id: number; name: EnvName };
}

export interface TeamMember {
  id: number;
  userId: number;
  teamId: number;
  roleInTeam: string;
  user: { id: number; name: string; email: string; role: Role };
}

export interface TeamAssignment {
  id: number;
  projectId: number;
  teamId: number;
  project: { id: number; name: string; status: ProjectStatus };
}

export interface Team {
  id: number;
  name: string;
  _count: { members: number; assignments: number };
  // Only present on the detail endpoint (GET /teams/:id).
  members?: TeamMember[];
  assignments?: TeamAssignment[];
}

export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type MetricType = 'CPU' | 'RAM';
export type AlertStatus = 'OPEN' | 'RESOLVED';

export interface UsagePoint {
  timestamp: string; // ISO date, start of the bucket
  cpu: number;
  ram: number;
}

export interface MetricsResponse {
  serverId: number;
  minutes: number;
  bucketSeconds: number;
  points: UsagePoint[];
  latest: { timestamp: string; cpu: number; ram: number } | null;
}

export interface UptimeResponse {
  serverId: number;
  hours: number;
  status: ServerStatus;
  availability: number | null; // null = no data
  upMinutes: number;
  totalMinutes: number;
  firstSampleAt: string | null;
  lastSampleAt: string | null;
}

export interface AlertRule {
  id: number;
  serverId: number;
  metric: MetricType;
  threshold: number;
  severity: Severity;
  server: { id: number; name: string };
  _count: { alerts: number };
}

export interface Alert {
  id: number;
  ruleId: number;
  serverId: number;
  severity: Severity;
  message: string;
  status: AlertStatus;
  createdAt: string;
  resolvedAt: string | null;
  server: { id: number; name: string };
  rule: { id: number; metric: MetricType; threshold: number };
}

export interface DashboardSummary {
  generatedAt: string;
  filters: { projectId: number | null; hours: number };
  counts: {
    projects: { total: number; active: number; archived: number };
    servers: { total: number; online: number; offline: number; maintenance: number };
    applications: { total: number; running: number; stopped: number; failed: number };
  };
  alerts: {
    open: number;
    bySeverity: Record<Severity, number>;
    recent: {
      id: number;
      severity: Severity;
      status: AlertStatus;
      message: string;
      createdAt: string;
      server: { id: number; name: string };
    }[];
  };
  usage: { windowMinutes: number; cpu: number | null; ram: number | null };
  history: { bucketSeconds: number; points: UsagePoint[] };
  availability: {
    average: number | null;
    servers: {
      serverId: number;
      name: string;
      status: ServerStatus;
      availability: number | null;
    }[];
  };
}