export type ProjectStatus = 'ACTIVE' | 'ARCHIVED';
export type ServerStatus = 'ONLINE' | 'OFFLINE' | 'MAINTENANCE';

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