const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function getRules(stationCode) {
  const q = stationCode ? `?station_code=${encodeURIComponent(stationCode)}` : '';
  return request(`/rules${q}`);
}

export async function getRule(id) {
  return request(`/rules/${id}`);
}

export async function createRule(body) {
  return request('/rules', { method: 'POST', body: JSON.stringify(body) });
}

export async function updateRule(id, body) {
  return request(`/rules/${id}`, { method: 'PUT', body: JSON.stringify(body) });
}

export async function deleteRule(id) {
  return request(`/rules/${id}`, { method: 'DELETE' });
}
