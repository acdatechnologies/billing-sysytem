import { restRequest } from './apiClient';

export interface SubscriptionPlan {
  id: 'MONTHLY' | 'YEARLY';
  name: string;
  priceInr: number;
  durationDays: number;
  features: string[];
}

export interface SubscriptionStatus {
  businessId: string;
  name: string;
  email: string;
  plan: 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LIFETIME';
  planStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  subscriptionEndsAt?: string;
  daysRemaining: number;
  isSuperAdmin: boolean;
  plans: SubscriptionPlan[];
}

export interface AdminBusinessRecord {
  businessId: string;
  name: string;
  email: string;
  phone: string;
  gstin?: string;
  plan: 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LIFETIME';
  planStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  effectiveStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  daysRemaining: number;
  isActive: boolean;
  isSuperAdmin: boolean;
  subscriptionEndsAt?: string;
  createdAt?: string;
}

export const subscriptionApi = {
  async getStatus(): Promise<SubscriptionStatus> {
    const res = await restRequest<{ success: boolean; subscription: SubscriptionStatus }>(
      '/subscription/status'
    );
    return res.subscription;
  },

  async listBusinesses(): Promise<AdminBusinessRecord[]> {
    const res = await restRequest<{ success: boolean; businesses: AdminBusinessRecord[] }>(
      '/admin/businesses'
    );
    return res.businesses || [];
  },

  async updateBusinessPlan(
    businessId: string,
    payload: {
      plan?: 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LIFETIME';
      planStatus?: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
      extendDays?: number;
      isActive?: boolean;
    }
  ): Promise<void> {
    await restRequest(`/admin/businesses/${encodeURIComponent(businessId)}/plan`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
