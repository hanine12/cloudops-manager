import type { Role } from './auth';

// Must mirror the backend rules (the backend still enforces them for real).
// Admin and DevOps can create and edit. Only Admin can delete.
export const canWrite = (role?: Role) => role === 'ADMIN' || role === 'DEVOPS';
export const canDelete = (role?: Role) => role === 'ADMIN';