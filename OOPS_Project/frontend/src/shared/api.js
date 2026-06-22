import axios from 'axios';
const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api';
const normalizedApiBaseUrl = rawApiBaseUrl === '/' ? '/' : rawApiBaseUrl.replace(/\/+$/, '') || '/api';
const derivedBackendBaseFromApi = normalizedApiBaseUrl.startsWith('http')
    ? normalizedApiBaseUrl.replace(/\/api$/i, '')
    : '';
const rawBackendBaseUrl = import.meta.env.VITE_BACKEND_BASE_URL ?? derivedBackendBaseFromApi;
const normalizedBackendBaseUrl = rawBackendBaseUrl.replace(/\/+$/, '');
export const api = axios.create({
    baseURL: normalizedApiBaseUrl || '/api',
});
export function resolveAssetUrl(url) {
    if (!url)
        return '';
    if (/^(https?:)?\/\//i.test(url)) {
        return url;
    }
    const normalizedPath = url.startsWith('/') ? url : `/${url}`;
    if (normalizedBackendBaseUrl) {
        return `${normalizedBackendBaseUrl}${normalizedPath}`;
    }
    return normalizedPath;
}
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${token}`;
        if (token === 'MASTER') {
            config.headers['X-Master-Role'] = localStorage.getItem('masterRole') || 'wholesaler';
        }
    }
    return config;
});
