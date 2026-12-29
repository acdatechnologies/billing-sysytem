import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Store,
  Crown,
} from 'lucide-react';
import { AdminBusinessRecord, subscriptionApi } from '../api/subscriptionApi';
import { useToast } from '../components/common';

export const SuperAdminPage: React.FC = () => {
  const toast = useToast();
  const [businesses, setBusinesses] = useState<AdminBusinessRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadBusinesses = useCallback(async () => {
    try {
      setIsLoading(true);
      const list = await subscriptionApi.listBusinesses();
      setBusinesses(list);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load tenant businesses.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  const handlePlanAction = async (
    businessId: string,
    payload: Parameters<typeof subscriptionApi.updateBusinessPlan>[1],
    label: string
  ) => {
    try {
      setUpdatingId(businessId);
      await subscriptionApi.updateBusinessPlan(businessId, payload);
      toast.success(label);
      await loadBusinesses();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update subscription.');
    } finally {
      setUpdatingId(null);
    }
  };

  const activeCount = businesses.filter((b) => b.effectiveStatus === 'ACTIVE').length;
  const expiredCount = businesses.filter((b) => b.effectiveStatus === 'EXPIRED').length;
  const suspendedCount = businesses.filter((b) => b.effectiveStatus === 'SUSPENDED').length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-rose-600/20 border border-rose-500/30 flex items-center justify-center text-rose-400">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold">VND Tech Super Admin — Tenant Control</h2>
            <p className="text-xs text-slate-400">
              Manage shop subscriptions, trials, and account access across Web & Mobile
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadBusinesses}
          disabled={isLoading}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh Tenants</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs text-slate-500 font-medium">Total Shops</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{businesses.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200">
          <p className="text-xs text-emerald-600 font-medium">Active</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{activeCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-amber-200">
          <p className="text-xs text-amber-600 font-medium">Expired</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{expiredCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-red-200">
          <p className="text-xs text-red-600 font-medium">Suspended</p>
          <p className="text-2xl font-bold text-red-700 mt-1">{suspendedCount}</p>
        </div>
      </div>

      {/* Tenant Cards / List */}
      <div className="space-y-3">
        {businesses.map((b) => {
          const isBusy = updatingId === b.businessId;
          return (
            <div
              key={b.businessId}
              className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Store className="w-4 h-4 text-rose-600" />
                  <span className="font-bold text-sm text-slate-900">{b.name}</span>
                  {b.isSuperAdmin && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-700 flex items-center gap-1">
                      <Crown className="w-3 h-3" /> ADMIN
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      b.effectiveStatus === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-700'
                        : b.effectiveStatus === 'EXPIRED'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {b.effectiveStatus}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700">
                    {b.plan}
                  </span>
                </div>

                <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
                  <span>{b.email}</span>
                  <span>Ph: {b.phone}</span>
                  {b.gstin && <span>GST: {b.gstin}</span>}
                  <span className="flex items-center gap-1 text-slate-700 font-medium">
                    <Clock className="w-3 h-3 text-slate-400" />
                    {b.plan === 'LIFETIME' || b.isSuperAdmin
                      ? 'Unlimited'
                      : `${b.daysRemaining} days left`}
                  </span>
                </div>
              </div>

              {!b.isSuperAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handlePlanAction(
                        b.businessId,
                        { plan: 'MONTHLY', extendDays: 30 },
                        `Extended ${b.name} by 30 days (Monthly)`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 text-xs font-semibold disabled:opacity-50"
                  >
                    +30 Days
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handlePlanAction(
                        b.businessId,
                        { plan: 'YEARLY', extendDays: 365 },
                        `Extended ${b.name} by 365 days (Yearly)`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-xs font-semibold disabled:opacity-50"
                  >
                    +1 Year
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handlePlanAction(
                        b.businessId,
                        { plan: 'LIFETIME', planStatus: 'ACTIVE', isActive: true },
                        `Activated Lifetime plan for ${b.name}`
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 text-xs font-semibold disabled:opacity-50"
                  >
                    Lifetime
                  </button>

                  {b.effectiveStatus === 'SUSPENDED' ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handlePlanAction(
                          b.businessId,
                          { planStatus: 'ACTIVE', isActive: true },
                          `Reactivated ${b.name}`
                        )
                      }
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        handlePlanAction(
                          b.businessId,
                          { planStatus: 'SUSPENDED', isActive: false },
                          `Suspended ${b.name}`
                        )
                      }
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 text-xs font-semibold disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Suspend
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
