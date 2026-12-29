import api from './api';

export async function fetchLinkedInCapabilities() {
  const response = await api.get('/linkedin/capabilities');
  return response.data;
}

export async function searchLinkedInPosts(payload) {
  const response = await api.post('/linkedin/search', payload, { timeout: 90000 });
  return response.data;
}

export async function cancelLinkedInExecution(executionId) {
  const response = await api.post(`/linkedin/executions/${executionId}/cancel`);
  return response.data;
}

export async function fetchLinkedInExecutions() {
  const response = await api.get('/linkedin/executions');
  return response.data;
}

export async function importLinkedInPost(payload) {
  const response = await api.post('/linkedin/posts/import', payload, { timeout: 90000 });
  return response.data;
}

export async function fetchLinkedInPosts(params = {}) {
  const response = await api.get('/linkedin/posts', { params });
  return response.data;
}

export async function fetchLinkedInPostById(id) {
  const response = await api.get(`/linkedin/posts/${id}`);
  return response.data;
}

export async function analyzeLinkedInPost(id) {
  const response = await api.post(`/linkedin/posts/${id}/analyze`, null, { timeout: 90000 });
  return response.data;
}

export async function fetchLinkedInOpportunities(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  const response = await api.get('/linkedin/opportunities', { params });
  return response.data;
}

export async function toggleLinkedInOpportunityShortlist(id, shortlisted) {
  const response = await api.patch(`/linkedin/opportunities/${id}/shortlist`, null, {
    params: shortlisted !== undefined ? { shortlisted } : undefined,
  });
  return response.data;
}

export async function deleteLinkedInOpportunity(id) {
  await api.delete(`/linkedin/opportunities/${id}`);
}

export async function fetchLinkedInRecruiters(params = {}) {
  const response = await api.get('/linkedin/recruiters', { params });
  return response.data;
}

export async function fetchLinkedInConfigurations() {
  const response = await api.get('/linkedin/search-configurations');
  return response.data;
}

export async function saveLinkedInConfiguration(payload) {
  const response = await api.post('/linkedin/search-configurations', payload);
  return response.data;
}

export async function deleteLinkedInConfiguration(id) {
  await api.delete(`/linkedin/search-configurations/${id}`);
}
