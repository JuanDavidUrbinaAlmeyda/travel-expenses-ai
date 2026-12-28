import type { AddReceiptBody, AppState, DecisionBody, EditReceiptBody, Role } from '@demo/shared';

async function request(method: string, path: string, body?: object): Promise<AppState> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new Error('There’s no connection to the server. Check your network and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.message ?? 'The server didn’t answer. Try again in a moment.');
  return data as AppState;
}

export const api = {
  state: () => request('GET', '/state'),
  role: (role: Role) => request('POST', '/role', { role }),
  reset: () => request('POST', '/reset'),
  add: (tripId: string, body: AddReceiptBody) => request('POST', `/trips/${tripId}/receipts`, body),
  edit: (id: string, body: EditReceiptBody) => request('PATCH', `/receipts/${id}`, body),
  remove: (id: string) => request('DELETE', `/receipts/${id}`),
  submit: (tripId: string) => request('POST', `/trips/${tripId}/submit`),
  decide: (tripId: string, body: DecisionBody) => request('POST', `/trips/${tripId}/decision`, body),
};
