import type { ProxyLogEntry, ProxyRoute, User } from './types';

let inMemoryToken: string | null = null;

async function requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'EdgeShield');
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
  });

  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || `Request failed (${res.status})` };
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }

  return data as T;
}

type AuthResponse = User & { token?: string };

export const api = {
  getSession: () => requestJson<{ user: User | null }>('/api/auth/session'),

  getMe: () => requestJson<User>('/api/me'),

  login: async (email: string, password: string): Promise<User> => {
    const res = await requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) inMemoryToken = res.token;
    return res;
  },

  register: async (email: string, password: string): Promise<User> => {
    const res = await requestJson<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) inMemoryToken = res.token;
    return res;
  },

  logout: async () => {
    inMemoryToken = null;
    return requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  },

  getRoutes: () => requestJson<ProxyRoute[]>('/api/routes'),

  getLogs: () => requestJson<ProxyLogEntry[]>('/api/logs'),

  createRoute: (payload: {
    slug: string;
    originUrl: string;
    rateLimitRpm: number;
    gatewayKey?: string;
    blockedIps?: string;
  }) =>
    requestJson<ProxyRoute>('/api/routes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRoute: (
    id: string,
    payload: {
      originUrl?: string;
      rateLimitRpm?: number;
      gatewayKey?: string;
      blockedIps?: string;
    }
  ) =>
    requestJson<ProxyRoute>(`/api/routes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteRoute: (id: string) =>
    requestJson<{ ok: boolean }>(`/api/routes/${id}`, {
      method: 'DELETE',
    }),

  createCheckoutSession: () =>
    requestJson<{ url: string }>('/api/create-checkout-session', {
      method: 'POST',
    }),

  createPortalSession: () =>
    requestJson<{ url: string }>('/api/create-portal-session', {
      method: 'POST',
    }),
};
