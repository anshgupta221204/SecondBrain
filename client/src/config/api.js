/**
 * API Base URL Configuration for Knowledge OS Frontend
 * 
 * - In local development: VITE_API_URL is empty, so requests resolve to relative '/api/...',
 *   which Vite proxies to http://localhost:5000.
 * - In production: VITE_API_URL is set (e.g., https://secondbrain-zf71.onrender.com),
 *   so requests resolve to VITE_API_URL + '/api/...'.
 */
const rawBaseUrl = import.meta.env.VITE_API_URL || '';
export const API_BASE_URL = rawBaseUrl.endsWith('/') ? rawBaseUrl.slice(0, -1) : rawBaseUrl;

/**
 * Constructs the target URL for an API endpoint
 * @param {string} endpoint - The API endpoint path (e.g. '/api/auth/me')
 * @returns {string} The full API URL or relative path
 */
export const getApiUrl = (endpoint) => {
  const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${cleanPath}`;
};
