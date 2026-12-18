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