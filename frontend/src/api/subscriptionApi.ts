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
  allowedScreens?: string[];
  userGroupName?: string;
  allScreens?: string[];
  plans: SubscriptionPlan[];
}

export interface AdminBusinessRecord {
  businessId: string;
  schemaName?: string;
  name: string;
  email: string;
  phone: string;
  panNumber?: string;
  gstin?: string;
  address?: string;
  userGroupId?: string;
  plan: 'TRIAL' | 'MONTHLY' | 'YEARLY' | 'LIFETIME';
  planStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  effectiveStatus: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  daysRemaining: number;
  isActive: boolean;
  isSuperAdmin: boolean;
  subscriptionEndsAt?: string;
  createdAt?: string;
}

export interface CompanyUserRecord {
  userId: string;
  businessId: string;
  name: string;
  email: string;
  phone?: string;
  userGroupId?: string;
  userGroupName?: string;
  allowedScreens?: string[];
  isActive: boolean;
}

export interface UserGroupRecord {
  groupId: string;
  businessId: string;
  name: string;
  description?: string;
  allowedScreens: string[];
  isActive: boolean;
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

  async createCompany(payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    panNumber?: string;
    gstin?: string;
    address?: string;
    userGroupId?: string;
    trialDays?: number;
  }): Promise<AdminBusinessRecord> {
    const res = await restRequest<{ success: boolean; business: AdminBusinessRecord }>(
      '/admin/businesses',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.business;
  },

  async updateCompany(
    businessId: string,
    payload: {
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
      panNumber?: string;
      gstin?: string;
      address?: string;
      userGroupId?: string;
    }
  ): Promise<AdminBusinessRecord> {
    const res = await restRequest<{ success: boolean; business: AdminBusinessRecord }>(
      `/admin/businesses/${encodeURIComponent(businessId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    return res.business;
  },

  async deleteCompany(businessId: string): Promise<void> {
    await restRequest(`/admin/businesses/${encodeURIComponent(businessId)}`, {
      method: 'DELETE',
    });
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

  async listCompanyUsers(businessId: string): Promise<CompanyUserRecord[]> {
    const res = await restRequest<{ success: boolean; users: CompanyUserRecord[] }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/users`
    );
    return res.users || [];
  },

  async createCompanyUser(
    businessId: string,
    payload: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      userGroupId?: string;
    }
  ): Promise<CompanyUserRecord> {
    const res = await restRequest<{ success: boolean; user: CompanyUserRecord }>(
      `/admin/businesses/${encodeURIComponent(businessId)}/users`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.user;
  },

  async updateCompanyUser(
    userId: string,
    payload: {
      userGroupId?: string;
      isActive?: boolean;
      name?: string;
      email?: string;
      phone?: string;
      password?: string;
    }
  ): Promise<void> {
    await restRequest(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteCompanyUser(userId: string): Promise<void> {
    await restRequest(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
    });
  },

  async listUserGroups(): Promise<{ groups: UserGroupRecord[]; allScreens: string[] }> {
    const res = await restRequest<{
      success: boolean;
      groups: UserGroupRecord[];
      allScreens: string[];
    }>('/admin/user-groups');
    return { groups: res.groups || [], allScreens: res.allScreens || [] };
  },

  async createUserGroup(payload: {
    name: string;
    description?: string;
    allowedScreens: string[];
  }): Promise<UserGroupRecord> {
    const res = await restRequest<{ success: boolean; group: UserGroupRecord }>(
      '/admin/user-groups',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.group;
  },

  async updateUserGroup(
    groupId: string,
    payload: { name?: string; description?: string; allowedScreens?: string[]; isActive?: boolean }
  ): Promise<void> {
    await restRequest(`/admin/user-groups/${encodeURIComponent(groupId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteUserGroup(groupId: string): Promise<void> {
    await restRequest(`/admin/user-groups/${encodeURIComponent(groupId)}`, {
      method: 'DELETE',
    });
  },
};
