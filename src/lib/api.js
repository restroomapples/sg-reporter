// API client for connecting to FastAPI backend
// Replace API_BASE_URL with your backend URL
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function fetchJSON(url, options = {}) {
  const response = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.statusText}`);
  }

  return response.json();
}

export async function fetchSchema() {
  return fetchJSON('/api/schema');
}

export async function executeReport(config) {
  return fetchJSON('/api/report', {
    method: 'POST',
    body: JSON.stringify(config),
  });
}

export async function exportToCSV(data) {
  return fetchJSON('/api/export/csv', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function exportToExcel(data) {
  return fetchJSON('/api/export/excel', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}
