// Central app config. Override the API origin with VITE_API_URL at build time.
export const API_BASE_URL = (
  import.meta.env?.VITE_API_URL || 'http://127.0.0.1:8000'
).replace(/\/+$/, '');

export const API_ROOT = `${API_BASE_URL}/api`;

// Temporary single-user id until auth exists.
export const DUMMY_USER_ID = '8f3c2e7b-6b4a-4c9a-9e6f-2d5c1a8f7e42';
