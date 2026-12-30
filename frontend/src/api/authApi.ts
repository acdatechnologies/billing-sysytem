import { restRequest } from './apiClient';

export interface AuthResponse {
  message: string;
  token: string;
  allowedScreens?: string[];
  isSuperAdmin?: boolean;
  user?: {
    userId: string;
    name: string;
    email: string;
    userGroupId?: string;
    userGroupName?: string;
  };
  business: {
    businessId: string;
    name: string;
    email: string;
    phone: string;
    gstin?: string;
    plan?: string;
    planStatus?: string;
    subscriptionEndsAt?: string;
  };
}

export const TOKEN_KEY = 'vnd_cloud_token';
export const BUSINESS_KEY = 'vnd_cloud_business';

export const authApi = {
  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  },

  isAuthenticated(): boolean {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    const res = await restRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.token) {
      localStorage.setItem(TOKEN_KEY, res.token);
      localStorage.setItem(BUSINESS_KEY, JSON.stringify(res.business));
    }
    return res;
  },

  async register(payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    gstin?: string;
    address?: string;
  }): Promise<AuthResponse> {
    const res = await restRequest<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (res.token) {
      localStorage.setItem(TOKEN_KEY, res.token);
      localStorage.setItem(BUSINESS_KEY, JSON.stringify(res.business));
    }
    return res;
  },

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(BUSINESS_KEY);
  },
};
