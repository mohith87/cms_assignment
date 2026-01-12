import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        // Network error (no response) - surface clearer message
        if (error.request && !error.response) {
            error.message = `Network Error: unable to reach API at ${API_BASE_URL}`;
            console.error('API network error:', error);
            return Promise.reject(error);
        }

        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }

        return Promise.reject(error);
    }
);

export default api;

// Auth API
export const authAPI = {
    login: (email, password) => requestWithRetry(() => api.post('/auth/login', { email, password })),
    register: (data) => api.post('/auth/register', data),
    getCurrentUser: () => api.get('/auth/me'),
};

// Simple retry wrapper for transient network errors
async function requestWithRetry(fn, retries = 2, delay = 1000) {
    try {
        return await fn();
    } catch (err) {
        // If no response (network error) and retries remain, wait and retry
        if (err.request && !err.response && retries > 0) {
            await new Promise((r) => setTimeout(r, delay));
            return requestWithRetry(fn, retries - 1, delay * 2);
        }
        throw err;
    }
}

// CMS API
export const cmsAPI = {
    // Programs
    getPrograms: (params) => api.get('/cms/programs', { params }),
    getProgram: (id) => api.get(`/cms/programs/${id}`),
    createProgram: (data) => api.post('/cms/programs', data),
    updateProgram: (id, data) => api.put(`/cms/programs/${id}`, data),
    deleteProgram: (id) => api.delete(`/cms/programs/${id}`),

    // Program Assets
    addProgramAsset: (programId, data) => api.post(`/cms/programs/${programId}/assets`, data),
    deleteProgramAsset: (programId, assetId) => api.delete(`/cms/programs/${programId}/assets/${assetId}`),

    // Terms
    createTerm: (programId, data) => api.post(`/cms/programs/${programId}/terms`, data),
    updateTerm: (id, data) => api.put(`/cms/terms/${id}`, data),
    deleteTerm: (id) => api.delete(`/cms/terms/${id}`),

    // Lessons
    getLesson: (id) => api.get(`/cms/lessons/${id}`),
    createLesson: (termId, data) => api.post(`/cms/terms/${termId}/lessons`, data),
    updateLesson: (id, data) => api.put(`/cms/lessons/${id}`, data),
    deleteLesson: (id) => api.delete(`/cms/lessons/${id}`),

    // Lesson Publishing
    publishLesson: (id) => api.post(`/cms/lessons/${id}/publish`),
    scheduleLesson: (id, publishAt) => api.post(`/cms/lessons/${id}/schedule`, { publish_at: publishAt }),
    archiveLesson: (id) => api.post(`/cms/lessons/${id}/archive`),

    // Lesson Assets
    addLessonAsset: (lessonId, data) => api.post(`/cms/lessons/${lessonId}/assets`, data),
    deleteLessonAsset: (lessonId, assetId) => api.delete(`/cms/lessons/${lessonId}/assets/${assetId}`),
};

// Catalog API (Public)
export const catalogAPI = {
    getPrograms: (params) => api.get('/catalog/programs', { params }),
    getProgram: (id) => api.get(`/catalog/programs/${id}`),
    getLesson: (id) => api.get(`/catalog/lessons/${id}`),
    getTopics: () => api.get('/catalog/topics'),
};

// Support API
export const supportAPI = {
    sendMessage: (message, sessionId) => api.post('/support/chat', { message, sessionId }),
    clearSession: (sessionId) => api.delete(`/support/session/${sessionId}`),
    checkHealth: () => api.get('/support/health'),
};

// Uploads
export const uploadsAPI = {
    presign: (filename, contentType) => api.post('/uploads/presign', { filename, contentType }),
    uploadLocal: (formData) => api.post('/uploads/local', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
};
