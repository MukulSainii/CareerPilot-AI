import api from './api';

export async function fetchJobs(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  const response = await api.get('/jobs', { params });
  return response.data;
}

export async function fetchJobById(id) {
  const response = await api.get(`/jobs/${id}`);
  return response.data;
}

export async function importJob(payload) {
  const response = await api.post('/jobs/import', payload);
  return response.data;
}

export async function searchJobs(payload) {
  const response = await api.post('/jobs/search', payload, { timeout: 90000 });
  return response.data;
}

export async function openBrowserLogin() {
  const response = await api.post('/jobs/browser-login');
  return response.data;
}

export async function analyzeJob(jobId, resumeId) {
  const params = resumeId ? { resumeId } : undefined;
  const response = await api.post(`/jobs/${jobId}/analyze`, null, {
    params,
    timeout: 90000,
  });
  return response.data;
}

export async function fetchAnalyses() {
  const response = await api.get('/analyses');
  return response.data;
}

export async function deleteJob(jobId) {
  await api.delete(`/jobs/${jobId}`);
}

export async function batchDeleteJobs(jobIds) {
  const response = await api.post('/jobs/batch-delete', { jobIds });
  return response.data;
}
