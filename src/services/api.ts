/**
 * API Service for Vehicle Management System
 * Handles all requests to the backend server
 */

// API base URL - defaults to the local backend during development.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://10.10.50.220:3000/api';

// Generic API functions
const apiCall = async (endpoint: string, options: RequestInit = {}) => {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`API call failed for ${endpoint}:`, error);
    throw error;
  }
};

// Vehicle API
export const vehicleAPI = {
  getAll: () => apiCall('/vehicles'),
  getById: (id: string) => apiCall(`/vehicles/${id}`),
  create: (data: any) => apiCall('/vehicles', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/vehicles/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/vehicles/${id}`, {
    method: 'DELETE',
  }),
};

// Driver API
export const driverAPI = {
  getAll: () => apiCall('/drivers'),
  getById: (id: string) => apiCall(`/drivers/${id}`),
  create: (data: any) => apiCall('/drivers', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/drivers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/drivers/${id}`, {
    method: 'DELETE',
  }),
};

// Trip API
export const tripAPI = {
  getAll: () => apiCall('/trips'),
  getById: (id: string) => apiCall(`/trips/${id}`),
  create: (data: any) => apiCall('/trips', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/trips/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/trips/${id}`, {
    method: 'DELETE',
  }),
};

// Department API
export const departmentAPI = {
  getAll: () => apiCall('/departments'),
};

// External Branches API (public endpoint providing branches list)


export const branchAPI = {
  getAll: async () => {
    const data = [
      {
        "BranchID": 111,
        "BranchName": "الأدارة العامة",
      }
    ];

    return data;
  },
};

// export const branchAPI = {
//   getAll: async () => {
//     const response = await fetch('http://41.38.217.73:3030/branches');
//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }

//     let data = await response.json();

//     const newBranch = {
//       "BranchID": 111,
//       "BranchName": "الأدارة العامة",
//       "BranchHeadSectorID": 17,
//       "BranchAddress": "42 شارع جامعة الدول العربية - المهندسين - الجيزة - ",
//       "BranchPhone": null,
//       "BranchEmail": null,
//       "BranchHeadConsultantID": 286,
//       "BranchNotes": null,
//       "BranchLan": null,
//       "BranchGovernorateID": 15,
//       "governorate_name_ar": "الجيزة",
//       "BranchCityID": 254,
//       "city_name_ar": "الجيزة",
//       "HeadConsultant": "دكتور مستشار حسين مدكور",
//       "BranchFax": null
//     };

//     data.push(newBranch);
//     return data;
//   },
// };

// export const branchAPI = {
//   getAll: async () => {
//     const response = await fetch('http://41.38.217.73:3030/branches');
//     if (!response.ok) {
//       throw new Error(`HTTP error! status: ${response.status}`);
//     }
//     const data = await response.json();
//     return data;
//   },
// };
// Dashboard API
export const dashboardAPI = {
  getStats: () => apiCall('/dashboard/stats'),
};

// Fuel Records API
export const fuelAPI = {
  getAll: () => apiCall('/fuel-records'),
  getById: (id: string) => apiCall(`/fuel-records/${id}`),
  create: (data: any) => apiCall('/fuel-records', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/fuel-records/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/fuel-records/${id}`, {
    method: 'DELETE',
  }),
};

// Maintenance Records API
export const maintenanceAPI = {
  getAll: () => apiCall('/maintenance-records'),
  getById: (id: string) => apiCall(`/maintenance-records/${id}`),
  create: (data: any) => apiCall('/maintenance-records', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/maintenance-records/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/maintenance-records/${id}`, {
    method: 'DELETE',
  }),
};

// Documents API
export const documentAPI = {
  getAll: () => apiCall('/documents'),
  getById: (id: string) => apiCall(`/documents/${id}`),
  create: (data: any) => apiCall('/documents', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/documents/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/documents/${id}`, {
    method: 'DELETE',
  }),
};

// Service Centers API
export const serviceCenterAPI = {
  getAll: () => apiCall('/service-centers'),
};

// Health check
export const healthCheck = () => apiCall('/health');

// Notifications API
export const notificationsAPI = {
  getAll: () => apiCall('/notifications'),
};

// Users API
export const userAPI = {
  getAll: () => apiCall('/users'),
  create: (data: any) => apiCall('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  }),
  update: (id: string, data: any) => apiCall(`/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  }),
  delete: (id: string) => apiCall(`/users/${id}`, {
    method: 'DELETE',
  }),
};

export const chatbotAPI = {
  ask: (message: string, history: Array<{ role: string; text: string }> = []) => apiCall('/chatbot', {
    method: 'POST',
    body: JSON.stringify({ message, history }),
  }),
};

export default {
  vehicleAPI,
  driverAPI,
  tripAPI,
  departmentAPI,
  dashboardAPI,
  fuelAPI,
  maintenanceAPI,
  documentAPI,
  serviceCenterAPI,
  healthCheck,
  userAPI,
  chatbotAPI,
  branchAPI,
}; 
