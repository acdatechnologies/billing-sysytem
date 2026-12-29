import React from 'react';
import { Crown, CheckCircle2, MessageCircle, RefreshCw, LogOut, AlertTriangle } from 'lucide-react';
import { SubscriptionStatus } from '../api/subscriptionApi';

interface SubscriptionLockedModalProps {
  subscription: SubscriptionStatus;
  onRefresh: () => void;
  onLogout: () => void;
}

export const SubscriptionLockedModal: React.FC<SubscriptionLockedModalProps> = ({
  subscription,
  onRefresh,
  onLogout,
}) => {
  const isSuspended = subscription.planStatus === 'SUSPENDED';

  const handleWhatsAppRenew = (planName: string, priceInr: number) => {
    const msg = encodeURIComponent(
      `Hi VND Tech, please activate/renew my billing subscription.\n` +
        `Shop: ${subscription.name}\n` +
        `Email: ${subscription.email}\n` +
        `Business ID: ${subscription.businessId}\n` +
        `Plan: ${planName} (Rs.${priceInr})`
    );
    window.open(`https://wa.me/918825508237?text=${msg}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden my-6">
        <div className="bg-gradient-to-r from-red-600 to-rose-600 p-6 text-white flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
              {isSuspended ? <AlertTriangle className="w-6 h-6" /> : <Crown className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-xl font-bold">
                {isSuspended ? 'Account Suspended' : 'Subscription Expired'}
              </h2>
              <p className="text-xs text-rose-100 mt-0.5">
                {subscription.name} ({subscription.email})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            {isSuspended
              ? 'Your shop account is currently suspended. All your invoices and stock data are safe — contact VND Tech support to reactivate.'
              : 'Your free trial or subscription period has ended. All your bills, products, and customer records are 100% safe — renew a plan below to continue billing.'}
          </div>

          {!isSuspended && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(subscription.plans || []).map((plan) => (
                <div
                  key={plan.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between ${
                    plan.id === 'YEARLY'
                      ? 'border-rose-300 bg-rose-50/40 ring-1 ring-rose-200'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-sm">{plan.name}</h3>
                      {plan.id === 'YEARLY' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                          BEST
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline gap-1">
                      <span className="text-2xl font-extrabold text-slate-900">₹{plan.priceInr}</span>
                      <span className="text-xs text-slate-500">
                        / {plan.durationDays === 365 ? 'year' : 'month'}
                      </span>
                    </div>
                    <ul className="mt-3 space-y-1.5">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleWhatsAppRenew(plan.name, plan.priceInr)}
                    className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Activate via WhatsApp / UPI</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <p className="text-xs text-slate-500">
              Already renewed? Click refresh to unlock immediately.
            </p>
            <button
              type="button"
              onClick={onRefresh}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Check Plan Status</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
