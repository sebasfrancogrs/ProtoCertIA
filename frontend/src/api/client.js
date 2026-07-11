import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const api = axios.create({ baseURL: `${BASE_URL}/api` });

export async function extractCertificate(file, onUploadProgress, force = false) {
  const form = new FormData();
  form.append('pdf', file);
  if (force) form.append('force', 'true');
  const { data } = await api.post('/extract', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress,
  });
  return data;
}

export async function generateCertificate(certData) {
  const { data } = await api.post('/generate', certData, { responseType: 'blob' });
  return data;
}

export async function previewCertificate(certData) {
  const { data } = await api.post('/generate/preview', certData, { responseType: 'blob' });
  return data;
}

export async function getCertificates(search = '', limit = 50) {
  const { data } = await api.get('/certs', { params: { search, limit } });
  return data.data;
}

export async function getCertificateById(id) {
  const { data } = await api.get(`/certs/${id}`);
  return data.data;
}

export async function searchProducts(q) {
  const { data } = await api.get('/certs/products/search', { params: { q } });
  return data.data;
}

export async function getHealth() {
  const { data } = await api.get('/health');
  return data;
}
