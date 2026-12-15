import axios from 'axios';

const API_BASE_URL = '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
});

// Attach JWT token if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authService = {
  login: async (email, password) => {
    const formData = new FormData();
    formData.append('username', email);
    formData.append('password', password);
    const response = await api.post('/auth/login', formData);
    if (response.data.access_token) {
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data));
    }
    return response.data;
  },

  demoLogin: async (role, careerSlug = 'software') => {
    const response = await api.post('/auth/demo-login', {
      role,
      career_slug: careerSlug,
    });
    if (response.data.access_token) {
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data));
    }
    return response.data;
  },

  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getCurrentUser: () => {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  getMe: async () => {
    const response = await api.get('/auth/me');
    const existingStr = localStorage.getItem('user');
    if (existingStr) {
      try {
        const existing = JSON.parse(existingStr);
        const merged = {
          ...existing,
          user_id: response.data.id,
          full_name: response.data.full_name,
          email: response.data.email,
          role: response.data.role,
          status: response.data.status,
          suspension_reason: response.data.suspension_reason ?? null,
          career_id: response.data.career_id ?? existing.career_id ?? null,
          career_slug: response.data.career?.slug ?? existing.career_slug ?? null,
          career_name: response.data.career?.name ?? existing.career_name ?? null,
          career_short_name:
            response.data.career?.short_name ?? existing.career_short_name ?? null,
          career_code: response.data.career?.code ?? existing.career_code ?? null,
          career: response.data.career ?? existing.career ?? null,
        };
        localStorage.setItem('user', JSON.stringify(merged));
        return merged;
      } catch {
        // ignore storage merge error
      }
    }
    return response.data;
  },
};

export const careerService = {
  getAll: async () => {
    const response = await api.get('/careers');
    return response.data;
  },
};

export const equipmentService = {
  getAll: async () => {
    const response = await api.get('/equipment');
    return response.data;
  },

  getById: async (id) => {
    const response = await api.get(`/equipment/${id}`);
    return response.data;
  },

  create: async (data) => {
    const response = await api.post('/equipment', data);
    return response.data;
  },

  update: async (id, data) => {
    const response = await api.put(`/equipment/${id}`, data);
    return response.data;
  },

  delete: async (id) => {
    const response = await api.delete(`/equipment/${id}`);
    return response.data;
  }
};

export const loanService = {
  getLoans: async () => {
    const response = await api.get('/loans');
    return response.data;
  },

  requestLoan: async (loanData) => {
    const response = await api.post('/loans', loanData);
    return response.data;
  },

  updateStatus: async (loanId, status, adminNotes = '', extra = {}) => {
    const response = await api.put(`/loans/${loanId}/status`, {
      status,
      admin_notes: adminNotes,
      ...extra,
    });
    return response.data;
  },

  cancelLoan: async (loanId) => {
    const response = await api.put(`/loans/${loanId}/cancel`);
    return response.data;
  },

  processReturn: async (loanId, returnData) => {
    const response = await api.put(`/loans/${loanId}/return`, returnData);
    return response.data;
  },

  lookupByPickupCode: async (code) => {
    const response = await api.get(`/loans/pickup/${encodeURIComponent(code)}`);
    return response.data;
  },

  confirmPickupByCode: async (code, payload = {}) => {
    const response = await api.post(`/loans/pickup/${encodeURIComponent(code)}/confirm`, payload);
    return response.data;
  },
};

export const settingsService = {
  getPickupSettings: async () => {
    const response = await api.get('/settings/pickup');
    return response.data;
  },

  updatePickupSettings: async (qrExpireMinutes) => {
    const response = await api.put('/settings/pickup', {
      qr_expire_minutes: qrExpireMinutes,
    });
    return response.data;
  },
};

export const userService = {
  getAll: async () => {
    const response = await api.get('/users');
    return response.data;
  },

  updateStatus: async (userId, status, suspensionReason = null) => {
    const response = await api.put(`/users/${userId}/status`, {
      status,
      ...(suspensionReason ? { suspension_reason: suspensionReason } : {}),
    });
    return response.data;
  }
};

export const activityService = {
  getAll: async () => {
    const response = await api.get('/activities');
    return response.data;
  }
};

export const uploadService = {
  uploadFile: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  }
};

export default api;
