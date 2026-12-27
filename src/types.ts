export type Status = 'scheduled' | 'progress' | 'waiting' | 'done';
export type Priority = 'low' | 'normal' | 'high' | 'urgent';
export type Lang = 'ar' | 'fr';
export const STATUSES: Status[] = ['scheduled', 'progress', 'waiting', 'done'];
export const PRIORITIES: Priority[] = ['low', 'normal', 'high', 'urgent'];

export type Photo = { id: string; file: string; note: string; at: number };
export type Task = {
  id: string;
  branchId: string;
  componentCode: string; // empty for branches other than the main warehouse
  place: string; // free text used by other branches
  typeId: string;
  title?: string;
  fault: string;
  status: Status;
  priority: Priority;
  at: number;
  createdAt: number;
  doneAt?: number;
  technician: string;
  cause: string;
  repair: string;
  parts: string;
  current: string;
  resistance: string;
  insulation: string;
  reminder: boolean;
  preventive: boolean;
  photos: Photo[];
};
export type Plan = { id: string; componentCode: string; title: string; days: number; next: number; active: boolean };
export type Named = { id: string; name: string };
export type CustomComponent = { code: string; equipment: string; name: string };
export type Settings = {
  lang: Lang;
  mode: 'system' | 'light' | 'dark';
  accent: string;
  corners: number;
  fontScale: number;
  reminders: boolean;
  summary: boolean;
  summaryHour: number;
};
export type Data = {
  settings: Settings;
  profile: { name: string; job: string; photo: string };
  branches: Named[];
  taskTypes: Named[];
  components: CustomComponent[];
  tasks: Task[];
  plans: Plan[];
};
export const MAIN_BRANCH = 'main';
