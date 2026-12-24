import api from './api';

export async function fetchApplications() {
  const response = await api.get('/applications');
  return response.data;
}

export async function fetchPendingApplications() {
  const response = await api.get('/applications/pending');
  return response.data;
}

export async function prepareApplication(payload) {
  const response = await api.post('/applications/prepare', payload);
  return response.data;
}

export async function batchPrepareApplications(payload) {
  const response = await api.post('/applications/batch-prepare', payload, { timeout: 60000 });
  return response.data;
}

export async function fillMissingForPending(answers) {
  const response = await api.post('/applications/fill-missing', answers, { timeout: 60000 });
  return response.data;
}

export async function batchApproveApplications(payload) {
  const response = await api.post('/applications/batch-approve', payload, { timeout: 60000 });
  return response.data;
}

export async function approveApplication(id, payload) {
  const response = await api.post(`/applications/${id}/approve`, payload);
  return response.data;
}

export async function rejectApplication(id, payload) {
  const response = await api.post(`/applications/${id}/reject`, payload);
  return response.data;
}

export async function submitApplication(id, payload) {
  const response = await api.post(`/applications/${id}/submit`, payload);
  return response.data;
}

export async function fetchAuditLogs(id) {
  const response = await api.get(`/applications/${id}/audit-logs`);
  return response.data;
}

export function getApplicationsCsvExportUrl() {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
  return `${baseUrl}/applications/export`;
}
