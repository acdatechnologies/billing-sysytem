import React from 'react';
import { Crown, CheckCircle2, MessageCircle, Clock, ShieldCheck, RefreshCw, AlertCircle } from 'lucide-react';
import { SubscriptionStatus } from '../api/subscriptionApi';

interface SubscriptionPageProps {
  subscription: SubscriptionStatus | null;
  error?: string | null;
  isLoading?: boolean;
  onRefresh: () => void;
}

export const SubscriptionPage: React.FC<SubscriptionPageProps> = ({
  subscription,
  error,
  isLoading = false,
  onRefresh,
}) => {
  if (!subscription) {
    if (error) {
      return (
        <div className="bg-white p-8 rounded-2xl border border-rose-200 max-w-xl mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Failed to load subscription details</h3>
            <p className="text-sm text-rose-600 mt-1">{error}</p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-sm text-slate-500">
        {isLoading ? 'Loading subscription details...' : 'No subscription details available.'}
      </div>
    );
  }

  const handleWhatsAppRenew = (planName: string, priceInr: number) => {
    const msg = encodeURIComponent(
      `Hi VND Tech, please activate/upgrade my billing subscription.\n` +
        `Company: ${subscription.name}\n` +
        `Email: ${subscription.email}\n` +
        `Company ID: ${subscription.businessId}\n` +
        `Plan: ${planName} (Rs.${priceInr})`
    );
    window.open(`https://wa.me/918825508237?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Current Plan Card */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-red-600 to-rose-500 flex items-center justify-center shadow-lg">
            {subscription.isSuperAdmin ? <ShieldCheck className="w-6 h-6" /> : <Crown className="w-6 h-6" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold">{subscription.name}</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {subscription.plan} • {subscription.planStatus}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-mono">
              Company ID: {subscription.businessId} • Role: {subscription.userGroupName || 'Owner'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] text-slate-400 flex items-center justify-end gap-1">
              <Clock className="w-3.5 h-3.5" /> Remaining
            </p>
            <p className="text-xl font-extrabold text-white">
              {subscription.plan === 'LIFETIME' || subscription.isSuperAdmin
                ? 'Unlimited'
                : `${subscription.daysRemaining} Days`}
            </p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Refresh Subscription Status"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Plans Grid */}
      <div>
        <h3 className="text-sm font-bold text-slate-800 mb-3">Available Subscription Plans</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(subscription.plans || []).map((plan) => (
            <div
              key={plan.id}
              className={`bg-white rounded-2xl border p-5 flex flex-col justify-between shadow-xs ${
                plan.id === 'YEARLY' ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900">{plan.name}</h4>
                  {plan.id === 'YEARLY' && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                      BEST VALUE
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-slate-900">₹{plan.priceInr}</span>
                  <span className="text-xs text-slate-500">
                    / {plan.durationDays === 365 ? 'year' : 'month'}
                  </span>
                </div>
                <ul className="mt-4 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleWhatsAppRenew(plan.name, plan.priceInr)}
                className="mt-5 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Upgrade / Renew via WhatsApp & UPI</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
