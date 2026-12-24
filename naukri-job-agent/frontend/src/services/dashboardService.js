import api from './api';

export async function fetchDashboardSummary() {
  const response = await api.get('/dashboard/summary');
  return response.data;
}

export async function fetchPreferences() {
  const response = await api.get('/preferences');
  return response.data;
}

export async function updatePreferences(payload) {
  const response = await api.put('/preferences', payload);
  return response.data;
}
