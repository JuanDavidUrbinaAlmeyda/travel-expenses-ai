import type { Category, TripStatus } from '@demo/shared';

const utc = { timeZone: 'UTC' } as const;
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...utc });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'short', day: 'numeric', ...utc });
const shortWeekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', ...utc });
const fullDay = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', ...utc });
const time = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDay = (iso: string) => day.format(new Date(iso));
export const formatWeekday = (iso: string) => weekday.format(new Date(iso));
export const formatShortWeekday = (iso: string) => shortWeekday.format(new Date(iso));
export const formatFullDay = (iso: string) => fullDay.format(new Date(iso));
export const formatRange = (start: string, end: string) => fullDay.formatRange(new Date(start), new Date(end));
export const formatTime = (iso: string) => time.format(new Date(iso));

export function daysOf(start: string, end: string) {
  const days: string[] = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86_400_000) days.push(new Date(t).toISOString().slice(0, 10));
  return days;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const firstName = (name: string) => name.split(' ')[0]!;

export const CATEGORY_LABEL: Record<Category, string> = { meal: 'Meals', lodging: 'Lodging', transport: 'Transport', parking: 'Parking', supplies: 'Supplies', other: 'Other' };
export const STATUS_LABEL: Record<TripStatus, string> = { draft: 'Draft', submitted: 'Waiting for approval', returned: 'Returned', approved: 'Approved' };

const MODEL_LABEL: Record<string, string> = { 'claude-haiku-5-5': 'Claude Haiku 5.5', 'claude-sonnet-5-6': 'Claude Sonnet 5.6' };
export const modelLabel = (id: string) => MODEL_LABEL[id] ?? id;
