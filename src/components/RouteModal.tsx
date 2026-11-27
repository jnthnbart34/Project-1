import { Lock, X } from 'lucide-react';
import { useState } from 'react';
import type { PlanLimits, PlanTier, ProxyRoute } from '../types';

interface RouteModalProps {
  plan: PlanTier;
  limits: PlanLimits;
  editingRoute: ProxyRoute | null;
  onClose: () => void;
  onSubmit: (payload: {
    slug: string;
    originUrl: string;
    rateLimitRpm: number;
    gatewayKey: string;
    blockedIps: string;
  }) => Promise<void>;
}

export function RouteModal({
  plan,
  limits,
  editingRoute,
  onClose,
  onSubmit,
}: RouteModalProps) {
  const isPro = plan === 'pro';
  const [slug, setSlug] = useState(editingRoute?.slug ?? '');
  const [originUrl, setOriginUrl] = useState(editingRoute?.originUrl ?? '');
  const [rateLimitRpm, setRateLimitRpm] = useState(
    String(editingRoute?.rateLimitRpm ?? Math.min(60, limits.maxRpm))
  );
  const [gatewayKey, setGatewayKey] = useState(editingRoute?.gatewayKey ?? '');
  const [blockedIps, setBlockedIps] = useState(editingRoute?.blockedIps.join(', ') ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        slug,
        originUrl,
        rateLimitRpm: Number(rateLimitRpm) || 60,
        gatewayKey,
        blockedIps,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save proxy route.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="route-modal-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              {editingRoute ? `Edit Route /r/${editingRoute.slug}` : 'Deploy New Proxy Route'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {editingRoute
                ? 'Update origin target, rate ceiling, or firewall policy.'
                : `Plan ceiling: up to ${limits.maxRpm.toLocaleString()} RPM per client IP.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
          {!editingRoute && (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="route-slug"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Route Slug
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!slug) setSlug('demo-api');
                    if (!originUrl) setOriginUrl('https://httpbin.org');
                  }}
                  className="text-xs font-medium text-sky-600 hover:text-sky-500 dark:text-sky-400 cursor-pointer"
                >
                  Fill httpbin.org preset
                </button>
              </div>
              <div className="mt-1.5 flex items-center rounded-lg border border-slate-300 bg-slate-50 focus-within:border-sky-500 focus-within:ring-1 focus-within:ring-sky-500 dark:border-slate-700 dark:bg-slate-950">
                <span className="border-r border-slate-300 px-3 py-2 font-mono text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  /r/
                </span>
                <input
                  id="route-slug"
                  type="text"
                  required
                  minLength={3}
                  maxLength={40}
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="my-api"
                  className="w-full bg-transparent px-3 py-2 font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder-slate-500"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="route-origin"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Origin Backend URL
            </label>
            <input
              id="route-origin"
              type="url"
              required
              value={originUrl}
              onChange={(e) => setOriginUrl(e.target.value)}
              placeholder="https://api.yourdomain.com"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Private and loopback IPs are blocked unless explicitly enabled on your host.
            </p>
          </div>

          <div>
            <label
              htmlFor="route-rpm"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Per-IP Rate Limit (Requests / Minute)
            </label>
            <input
              id="route-rpm"
              type="number"
              required
              min={1}
              max={limits.maxRpm}
              value={rateLimitRpm}
              onChange={(e) => setRateLimitRpm(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Pro Firewall Controls
              </span>
              {!isPro && (
                <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                  <Lock className="h-3 w-3" />
                  Requires Pro plan
                </span>
              )}
            </div>

            <div>
              <label
                htmlFor="route-key"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Required x-gateway-key Header (Optional)
              </label>
              <input
                id="route-key"
                type="text"
                disabled={!isPro}
                value={gatewayKey}
                onChange={(e) => setGatewayKey(e.target.value)}
                placeholder={isPro ? 'Optional secret token' : 'Available on Pro'}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 placeholder-slate-400 disabled:cursor-not-allowed disabled:opacity-50 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="route-ips"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Blocked Client IPs (Comma-separated)
              </label>
              <input
                id="route-ips"
                type="text"
                disabled={!isPro}
                value={blockedIps}
                onChange={(e) => setBlockedIps(e.target.value)}
                placeholder={isPro ? '203.0.113.5, 198.51.100.2' : 'Available on Pro'}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-sm text-slate-900 placeholder-slate-400 disabled:cursor-not-allowed disabled:opacity-50 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingRoute ? 'Save Policy' : 'Deploy Route'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
