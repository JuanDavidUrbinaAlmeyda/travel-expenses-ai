import type { AddReceiptBody, AppState, DecisionBody, EditReceiptBody, SignedOut, SignInBody } from '@demo/shared';

export type Answer = AppState | SignedOut;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function request(method: string, path: string, body?: object): Promise<Answer> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new ApiError('There’s no connection to the server. Check your network and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new ApiError(data?.message ?? 'The server didn’t answer. Try again in a moment.', response.status);
  return data as Answer;
}

export const api = {
  state: () => request('GET', '/state'),
  signIn: (body: SignInBody) => request('POST', '/sign-in', body),
  signOut: () => request('POST', '/sign-out'),
  reset: () => request('POST', '/reset'),
  add: (tripId: string, body: AddReceiptBody) => request('POST', `/trips/${tripId}/receipts`, body),
  edit: (id: string, body: EditReceiptBody) => request('PATCH', `/receipts/${id}`, body),
  remove: (id: string) => request('DELETE', `/receipts/${id}`),
  submit: (tripId: string) => request('POST', `/trips/${tripId}/submit`),
  decide: (tripId: string, body: DecisionBody) => request('POST', `/trips/${tripId}/decision`, body),
};
