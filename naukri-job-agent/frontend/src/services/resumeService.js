import api from './api';

export async function fetchResumes() {
  const response = await api.get('/resumes');
  return response.data;
}

export async function fetchResumeById(id) {
  const response = await api.get(`/resumes/${id}`);
  return response.data;
}

export async function uploadResume(file) {
  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/resumes/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
}

export async function customizeResume(resumeId, payload) {
  const response = await api.post(`/resumes/${resumeId}/customize`, payload, {
    timeout: 90000,
  });
  return response.data;
}

export function getResumeDownloadUrl(id) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
  return `${baseUrl}/resumes/${id}/download`;
}
