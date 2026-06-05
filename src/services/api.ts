export interface StockItem {
  id: number;
  name: string;
  sku: string;
  hsn_code: string;
  gst_rate: number;
  quantity: number;
  unit: string;
  reorder_level: number;
  godown: string;
  price_per_unit: number;
  image_path: string | null;
}

export interface DispatchItem {
  dispatch_id: number;
  stock_item_id: number;
  quantity: number;
  price_per_unit: number;
  name?: string;
  sku?: string;
  hsn_code?: string;
  gst_rate?: number;
  unit?: string;
}

export interface DispatchOrder {
  id: number;
  challan_number: string;
  date: string;
  customer_name: string;
  customer_gstin: string | null;
  delivery_address: string;
  state: string;
  transporter_name: string;
  lr_number: string | null;
  status: 'Pending' | 'Dispatched' | 'Delivered' | 'Cancelled';
  items: DispatchItem[];
}

export interface User {
  username: string;
  role: 'admin' | 'guest';
}

const TOKEN_KEY = 'ashu_stock_dispatch_token';

export const api = {
  getToken: (): string | null => {
    return localStorage.getItem(TOKEN_KEY);
  },

  setToken: (token: string): void => {
    localStorage.setItem(TOKEN_KEY, token);
  },

  removeToken: (): void => {
    localStorage.removeItem(TOKEN_KEY);
  },

  // Helper to make authenticated requests
  request: async (url: string, options: RequestInit = {}) => {
    const token = api.getToken();
    const headers = new Headers(options.headers || {});
    
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    
    // Don't set Content-Type if we are uploading FormData (let browser set boundary)
    if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  },

  // Auth API
  login: async (username: string, password: string): Promise<{ token: string; user: User }> => {
    const res = await api.request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    api.setToken(res.token);
    return res;
  },

  getCurrentUser: async (): Promise<{ user: User }> => {
    return api.request('/api/auth/me');
  },

  // Stock API
  getStock: async (): Promise<StockItem[]> => {
    return api.request('/api/stock');
  },

  createStock: async (item: Omit<StockItem, 'id'>): Promise<StockItem> => {
    return api.request('/api/stock', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  },

  updateStock: async (id: number, item: Omit<StockItem, 'id'>): Promise<StockItem> => {
    return api.request(`/api/stock/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    });
  },

  deleteStock: async (id: number): Promise<{ message: string }> => {
    return api.request(`/api/stock/${id}`, {
      method: 'DELETE',
    });
  },

  uploadImage: async (file: File): Promise<{ image_url: string }> => {
    const formData = new FormData();
    formData.append('image', file);
    return api.request('/api/upload', {
      method: 'POST',
      body: formData,
    });
  },

  // Dispatch API
  getDispatches: async (): Promise<DispatchOrder[]> => {
    return api.request('/api/dispatches');
  },

  createDispatch: async (data: {
    customer_name: string;
    customer_gstin?: string;
    delivery_address: string;
    state: string;
    transporter_name: string;
    lr_number?: string;
    items: { stock_item_id: number; quantity: number }[];
  }): Promise<DispatchOrder> => {
    return api.request('/api/dispatches', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateDispatchStatus: async (id: number, status: DispatchOrder['status']): Promise<DispatchOrder> => {
    return api.request(`/api/dispatches/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },
};
