import {
  Activity,
  Check,
  Copy,
  CreditCard,
  LogOut,
  Menu,
  Moon,
  Pencil,
  Plus,
  Route as RouteIcon,
  Search,
  Send,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { BillingView } from './components/BillingView';
import { LandingAuth } from './components/LandingAuth';
import { LegalPage } from './components/LegalPage';
import { RequestTesterView } from './components/RequestTesterView';
import { RouteModal } from './components/RouteModal';
import { TrafficLogsView } from './components/TrafficLogsView';
import type { AlertBanner, ConsoleTab, LegalDoc, ProxyLogEntry, ProxyRoute, User } from './types';

function resolveLegalDoc(pathname: string): LegalDoc | null {
  if (pathname === '/terms') return 'terms';
  if (pathname === '/privacy') return 'privacy';
  if (pathname === '/abuse') return 'abuse';
  return null;
}

const TAB_LABELS: Record<ConsoleTab, string> = {
  routes: 'Proxy Routes',
  logs: 'Traffic Logs',
  tester: 'Request Tester',
  billing: 'Billing & Plan',
};

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);

  const [activeTab, setActiveTab] = useState<ConsoleTab>('routes');
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);

  const [routes, setRoutes] = useState<ProxyRoute[]>([]);
  const [logs, setLogs] = useState<ProxyLogEntry[]>([]);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [autoRefreshLogs, setAutoRefreshLogs] = useState<boolean>(false);

  const [routeSearch, setRouteSearch] = useState<string>('');
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingRoute, setEditingRoute] = useState<ProxyRoute | null>(null);
  const [testerSlug, setTesterSlug] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [alert, setAlert] = useState<AlertBanner | null>(null);

  const pushAlert = useCallback((type: AlertBanner['type'], message: string) => {
    const id = `${Date.now()}-${Math.random()}`;
    setAlert({ id, type, message });
  }, []);

  useEffect(() => {
    if (!alert) return;
    const timer = window.setTimeout(() => {
      setAlert((prev) => (prev?.id === alert.id ? null : prev));
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [alert]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setDataLoading(true);
    try {
      const [meRes, routesRes, logsRes] = await Promise.all([
        api.getMe(),
        api.getRoutes(),
        api.getLogs(),
      ]);
      setUser(meRes);
      setRoutes(routesRes);
      setLogs(logsRes);
    } catch (err) {
      if (err instanceof Error && err.message.toLowerCase().includes('authentication')) {
        setUser(null);
      } else {
        pushAlert('error', err instanceof Error ? err.message : 'Failed to load workspace data.');
      }
    } finally {
      setDataLoading(false);
    }
  }, [pushAlert]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const params = new URLSearchParams(window.location.search);
      const checkout = params.get('checkout');
      if (checkout === 'success') {
        pushAlert('success', 'Subscription active. Pro gateway limits update via Stripe webhook.');
        window.history.replaceState({}, '', window.location.pathname);
      } else if (checkout === 'canceled') {
        pushAlert('info', 'Checkout was canceled. Your current plan remains unchanged.');
        window.history.replaceState({}, '', window.location.pathname);
      }

      try {
        const { user: sessionUser } = await api.getSession();
        if (!active) return;
        setUser(sessionUser);
        if (sessionUser) {
          const [routesRes, logsRes] = await Promise.all([api.getRoutes(), api.getLogs()]);
          if (!active) return;
          setRoutes(routesRes);
          setLogs(logsRes);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, [pushAlert]);

  useEffect(() => {
    if (!user || !autoRefreshLogs || activeTab !== 'logs') return;
    const timer = window.setInterval(() => {
      void refreshWorkspace();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [user, autoRefreshLogs, activeTab, refreshWorkspace]);

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    if (!q) return routes;
    return routes.filter(
      (r) =>
        r.slug.toLowerCase().includes(q) ||
        r.originUrl.toLowerCase().includes(q)
    );
  }, [routes, routeSearch]);

  const legalDoc = resolveLegalDoc(pathname);
  if (legalDoc) {
    return <LegalPage doc={legalDoc} onNavigate={navigate} />;
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <p className="text-sm font-medium">Loading EdgeShield Gateway...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingAuth
        onAuthenticated={async (authedUser) => {
          setUser(authedUser);
          await refreshWorkspace();
        }}
        onNavigate={navigate}
      />
    );
  }

  const totalForwarded = routes.reduce((acc, r) => acc + r.stats.forwarded, 0);
  const totalBlocked = routes.reduce((acc, r) => acc + r.stats.blocked, 0);

  async function handleSaveRoute(payload: {
    slug: string;
    originUrl: string;
    rateLimitRpm: number;
    gatewayKey: string;
    blockedIps: string;
  }) {
    if (editingRoute) {
      await api.updateRoute(editingRoute.id, {
        originUrl: payload.originUrl,
        rateLimitRpm: payload.rateLimitRpm,
        gatewayKey: payload.gatewayKey,
        blockedIps: payload.blockedIps,
      });
      pushAlert('success', `Updated policy for /r/${editingRoute.slug}.`);
    } else {
      const created = await api.createRoute(payload);
      pushAlert('success', `Route /r/${created.slug} is live.`);
    }
    await refreshWorkspace();
  }

  async function handleDeleteRoute(route: ProxyRoute) {
    try {
      await api.deleteRoute(route.id);
      setConfirmDeleteId(null);
      pushAlert('info', `Deleted route /r/${route.slug}.`);
      await refreshWorkspace();
    } catch (err) {
      pushAlert('error', err instanceof Error ? err.message : 'Unable to delete route.');
    }
  }

  async function handleCopyEndpoint(route: ProxyRoute) {
    const url = `${window.location.origin}/r/${route.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(route.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === route.id ? null : prev)), 2000);
    } catch {
      pushAlert('info', `Endpoint URL: ${url}`);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setRoutes([]);
      setLogs([]);
    }
  }

  const navItems: Array<{ id: ConsoleTab; label: string; icon: typeof RouteIcon }> = [
    { id: 'routes', label: 'Proxy Routes', icon: RouteIcon },
    { id: 'logs', label: 'Traffic Logs', icon: Activity },
    { id: 'tester', label: 'Request Tester', icon: Send },
    { id: 'billing', label: 'Billing & Plan', icon: CreditCard },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Workspace Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              EdgeShield
            </span>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1 p-3" aria-label="Console Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account & Utilities Footer */}
        <div className="space-y-4 border-t border-slate-200 p-4 dark:border-slate-800">
          <div>
            <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
              {user.email}
            </p>
            <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {user.plan === 'pro' ? 'Pro Plan' : 'Free Plan'} ·{' '}
              {user.monthlyRequests.toLocaleString()} / {user.limits.monthlyRequests.toLocaleString()}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {isDark ? 'Light' : 'Dark'}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => navigate('/terms')}
              className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/privacy')}
              className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => navigate('/abuse')}
              className="hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Abuse
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 dark:text-slate-400">Console</span>
              <span className="text-slate-400 dark:text-slate-600">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user.plan === 'free' && activeTab !== 'billing' && (
              <button
                type="button"
                onClick={() => setActiveTab('billing')}
                className="hidden sm:inline-flex items-center rounded-lg border border-emerald-600/40 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Upgrade to Pro
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingRoute(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New Route
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
          {alert && (
            <div
              role="status"
              className={`mb-6 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-xs font-medium ${
                alert.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300'
                  : alert.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <span>{alert.message}</span>
              <button
                type="button"
                onClick={() => setAlert(null)}
                aria-label="Dismiss notification"
                className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'routes' && (
            <div className="space-y-6">
              {/* 4-Column Metric Strip */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Active Routes</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {routes.length} / {user.limits.maxRoutes}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Monthly Quota</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {user.monthlyRequests.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Forwarded</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {totalForwarded.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Blocked / Limited</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                    {totalBlocked.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Search Bar when routes exist */}
              {routes.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={routeSearch}
                      onChange={(e) => setRouteSearch(e.target.value)}
                      placeholder="Search routes by slug or origin..."
                      className="w-72 rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-8 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Showing {filteredRoutes.length} of {routes.length} routes
                  </p>
                </div>
              )}

              {/* Routes List / Empty State */}
              {routes.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-16 text-center dark:border-slate-800 dark:bg-slate-900">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    No proxy routes deployed yet
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    Create your first inbound gateway route to put per-IP rate limiting, request
                    telemetry, and firewall rules in front of any backend API.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoute(null);
                      setModalOpen(true);
                    }}
                    className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Deploy First Route
                  </button>
                </div>
              ) : filteredRoutes.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  No routes match &ldquo;{routeSearch}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {filteredRoutes.map((route) => {
                    const proxyEndpoint = `${window.location.origin}/r/${route.slug}`;
                    const isConfirmingDelete = confirmDeleteId === route.id;
                    return (
                      <div key={route.id} className="p-6">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-base font-semibold text-slate-900 dark:text-slate-100">
                                /r/{route.slug}
                              </span>
                              <span className="text-slate-400" aria-hidden="true">
                                &rarr;
                              </span>
                              <span className="truncate font-mono text-xs text-sky-600 dark:text-sky-400">
                                {route.originUrl}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-mono tabular-nums">
                                Limit: {route.rateLimitRpm} RPM/IP
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>
                                Key Auth: {route.gatewayKey ? 'Required' : 'Open'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                Blocked IPs: {route.blockedIps.length}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 pt-1">
                              <code className="truncate rounded bg-slate-100 px-2 py-1 font-mono text-xs text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                                {proxyEndpoint}
                              </code>
                              <button
                                type="button"
                                onClick={() => handleCopyEndpoint(route)}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {copiedId === route.id ? (
                                  <>
                                    <Check className="h-3 w-3 text-emerald-500" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    Copy
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setTesterSlug(route.slug);
                                setActiveTab('tester');
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Send className="h-3 w-3" />
                              Test
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setEditingRoute(route);
                                setModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRoute(route)}
                                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(route.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Route Stats Line */}
                        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800/80 dark:text-slate-400">
                          <span className="font-mono tabular-nums">
                            Forwarded: <strong className="text-slate-900 dark:text-slate-100">{route.stats.forwarded}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Blocked: <strong className="text-slate-900 dark:text-slate-100">{route.stats.blocked}</strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Upstream Errors: <strong className="text-slate-900 dark:text-slate-100">{route.stats.errors}</strong>
                          </span>
                          {route.logs.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => setActiveTab('logs')}
                                className="font-medium text-sky-600 hover:text-sky-500 dark:text-sky-400 cursor-pointer"
                              >
                                View {route.logs.length} recent logs
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <TrafficLogsView
              routes={routes}
              logs={logs}
              loading={dataLoading}
              autoRefresh={autoRefreshLogs}
              onToggleAutoRefresh={() => setAutoRefreshLogs((prev) => !prev)}
              onRefresh={() => void refreshWorkspace()}
              onGoToTester={() => setActiveTab('tester')}
            />
          )}

          {activeTab === 'tester' && (
            <RequestTesterView
              routes={routes}
              initialSlug={testerSlug}
              onRequestComplete={refreshWorkspace}
              onCreateRouteClick={() => {
                setEditingRoute(null);
                setModalOpen(true);
              }}
            />
          )}

          {activeTab === 'billing' && (
            <BillingView
              user={user}
              onError={(msg) => pushAlert('error', msg)}
            />
          )}
        </main>
      </div>

      {modalOpen && (
        <RouteModal
          plan={user.plan}
          limits={user.limits}
          editingRoute={editingRoute}
          onClose={() => {
            setModalOpen(false);
            setEditingRoute(null);
          }}
          onSubmit={handleSaveRoute}
        />
      )}
    </div>
  );
}
