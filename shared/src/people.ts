import type { Role } from './domain.ts';

export interface Person {
  email: string;
  name: string;
  role: Role;
  job: string;
}

/** The invented staff of an invented company. The sign-in page offers them, so the password is public on purpose. */
export const DEMO_PASSWORD = 'demo-2026';
export const DEMO_PEOPLE: Person[] = [
  { email: 'maya@northvale.example', name: 'Maya Torres', role: 'employee', job: 'Site engineer' },
  { email: 'daniel@northvale.example', name: 'Daniel Okafor', role: 'approver', job: 'Finance lead' },
  { email: 'priya@northvale.example', name: 'Priya Nair', role: 'employee', job: 'Quality auditor' },
  { email: 'tomas@northvale.example', name: 'Tomás Lind', role: 'employee', job: 'Survey technician' },
];
