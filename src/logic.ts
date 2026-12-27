import type { Task, Plan } from './types';

export const DAY = 86_400_000;
/** Left-to-right isolate, so codes and numbers keep their order in Arabic text. */
export const ltr = (v: string | number) => `\u2066${v}\u2069`;
const pad = (n: number) => String(n).padStart(2, '0');
export const fmtDate = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
};
export const fmtDateTime = (t: number) => `${fmtDate(t)} ${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}`;
export const westernDigits = (s: string) =>
  s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (c) => String(c.charCodeAt(0) & 0xf)).replace(/\u066B/g, '.');

export const isOverdue = (t: Task, now: number) => t.status !== 'done' && t.at < now;
export const isToday = (t: Task, now: number) => t.status !== 'done' && fmtDate(t.at) === fmtDate(now);

/** Same fault twice, or three corrective tasks, on one component within 90 days. */
export function isRepeated(history: Task[], now: number) {
  const recent = history.filter((t) => !t.preventive && t.createdAt >= now - 90 * DAY);
  const faults = recent.map((t) => t.fault.trim().toLowerCase()).filter(Boolean);
  return recent.length >= 3 || new Set(faults).size < faults.length;
}

/** First occurrence strictly after now. */
export function nextDue(due: number, days: number, now: number) {
  const step = Math.max(1, days) * DAY;
  return due > now ? due : due + (Math.floor((now - due) / step) + 1) * step;
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Creates one task for each due plan. Returns null when nothing is due. */
export function generateDue(tasks: Task[], plans: Plan[], now: number, technician: string) {
  if (!plans.some((p) => p.active && p.next <= now)) return null;
  const added: Task[] = [];
  const updated = plans.map((p) => {
    if (!p.active || p.next > now) return p;
    added.push({
      id: newId(), branchId: 'main', componentCode: p.componentCode, place: '', typeId: 'preventive', fault: p.title,
      status: 'scheduled', priority: 'normal', at: p.next, createdAt: now, technician, cause: '', repair: '', parts: '',
      current: '', resistance: '', insulation: '', reminder: true, preventive: true, photos: [],
    });
    return { ...p, next: nextDue(p.next, p.days, now) };
  });
  return { tasks: [...added, ...tasks], plans: updated };
}
