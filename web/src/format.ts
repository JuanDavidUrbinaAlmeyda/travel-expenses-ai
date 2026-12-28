import type { Category, TripStatus } from '@demo/shared';

const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const time = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

const fullDay = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

export const formatFullDay = (iso: string) => fullDay.format(new Date(iso));
export const formatDay = (iso: string | null) => (iso ? day.format(new Date(iso)) : 'No date');
export const formatRange = (start: string, end: string) => day.formatRange(new Date(start), new Date(end));
export const formatTime = (iso: string) => time.format(new Date(iso));

export const CATEGORY_LABEL: Record<Category, string> = { meal: 'Meal', lodging: 'Lodging', transport: 'Transport', parking: 'Parking', supplies: 'Supplies', other: 'Other' };
export const STATUS_LABEL: Record<TripStatus, string> = { draft: 'Draft', submitted: 'Waiting for approval', returned: 'Returned', approved: 'Approved' };

const MODEL_LABEL: Record<string, string> = { 'claude-haiku-5-5': 'Claude Haiku 5.5', 'claude-sonnet-5-6': 'Claude Sonnet 5.6' };
export const modelLabel = (id: string) => MODEL_LABEL[id] ?? id;
