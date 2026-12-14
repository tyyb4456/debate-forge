import { API_ROOT } from './config';

const DEFAULT_HEADERS = {
  'Content-Type': 'application/json',
  'ngrok-skip-browser-warning': 'true',
};

/** Fetch a path on the API with shared headers. Returns the raw Response. */
export function request(path, options = {}) {
  return fetch(`${API_ROOT}${path}`, {
    ...options,
    headers: { ...DEFAULT_HEADERS, ...options.headers },
  });
}

/** POST JSON to the API. Throws when the server answers with an error. */
export async function post(path, body) {
  const res = await request(path, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} answered ${res.status}`);
  return res.json();
}
