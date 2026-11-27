import { ExternalLink, Lock } from 'lucide-react';
import { useState } from 'react';
import { api } from '../api';
import type { User } from '../types';

interface BillingViewProps {
  user: User;
  onError: (msg: string) => void;
}

export function BillingView({ user, onError }: BillingViewProps) {
  const [busy, setBusy] = useState(false);
  const isPro = user.plan === 'pro';
  const pct = Math.min(100, Math.round((user.monthlyRequests / user.limits.monthlyRequests) * 100));

  async function handleCheckout() {
    setBusy(true);
    try {
      const { url } = await api.createCheckoutSession();
      if (url) window.location.assign(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to start Stripe checkout.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePortal() {
    setBusy(true);
    try {
      const { url } = await api.createPortalSession();
      if (url) window.location.assign(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to open Stripe billing portal.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Current Monthly Usage */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Current Plan · {user.usageMonth}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              {isPro ? 'EdgeShield Pro ($19/month)' : 'EdgeShield Free ($0/month)'}
            </h2>
          </div>

          {isPro ? (
            <button
              type="button"
              disabled={busy}
              onClick={handlePortal}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage or Cancel Billing
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckout}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {busy ? 'Opening Checkout...' : 'Upgrade to Pro ($19/mo)'}
            </button>
          )}
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-400">Monthly forwarded quota</span>
            <span className="font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
              {user.monthlyRequests.toLocaleString()} / {user.limits.monthlyRequests.toLocaleString()}{' '}
              requests ({pct}%)
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full transition-all ${
                pct >= 90 ? 'bg-red-600' : pct >= 70 ? 'bg-amber-500' : 'bg-sky-600'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Plan Matrix */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-baseline justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Free Plan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                For early-stage teams &amp; evaluation
              </p>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums">$0/mo</span>
          </div>
          <dl className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Maximum routes</dt>
              <dd className="font-mono font-medium tabular-nums">1 route</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Monthly request cap</dt>
              <dd className="font-mono font-medium tabular-nums">10,000 requests</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Per-IP RPM ceiling</dt>
              <dd className="font-mono font-medium tabular-nums">60 RPM</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">IP blocklist &amp; gateway key</dt>
              <dd className="text-slate-400">Unavailable</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-sky-500/50 bg-white p-6 dark:border-sky-500/40 dark:bg-slate-900">
          <div className="flex items-baseline justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pro Plan
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                For scaling operations &amp; production APIs
              </p>
            </div>
            <span className="font-mono text-lg font-bold tabular-nums">$19/mo</span>
          </div>
          <dl className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Maximum routes</dt>
              <dd className="font-mono font-medium tabular-nums">10 routes</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Monthly request cap</dt>
              <dd className="font-mono font-medium tabular-nums">1,000,000 requests</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Per-IP RPM ceiling</dt>
              <dd className="font-mono font-medium tabular-nums">1,000 RPM</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-600 dark:text-slate-400">IP blocklist &amp; gateway key</dt>
              <dd className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                <Lock className="h-3 w-3" />
                Enabled
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
