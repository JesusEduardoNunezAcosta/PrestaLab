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
  }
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

  updateStatus: async (loanId, status, adminNotes = '') => {
    const response = await api.put(`/loans/${loanId}/status`, {
      status,
      admin_notes: adminNotes
    });
    return response.data;
  },

  processReturn: async (loanId, returnData) => {
    const response = await api.put(`/loans/${loanId}/return`, returnData);
    return response.data;
  }
};

export const userService = {
  getAll: async () => {
    const response = await api.get('/users');
    return response.data;
  },

  updateStatus: async (userId, status) => {
    const response = await api.put(`/users/${userId}/status`, { status });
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
