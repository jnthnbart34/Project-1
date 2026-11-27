import { RefreshCw, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ProxyLogEntry, ProxyRoute } from '../types';

interface TrafficLogsViewProps {
  routes: ProxyRoute[];
  logs: ProxyLogEntry[];
  loading: boolean;
  autoRefresh: boolean;
  onToggleAutoRefresh: () => void;
  onRefresh: () => void;
  onGoToTester: () => void;
}

type StatusFilter = 'all' | 'forwarded' | 'blocked' | 'errors';

function formatStatusLabel(status: number): { text: string; className: string } {
  if (status >= 200 && status < 400) {
    return {
      text: `${status} OK`,
      className: 'text-emerald-600 dark:text-emerald-400',
    };
  }
  if (status === 429 || status === 403 || status === 401) {
    return {
      text: `${status} Blocked`,
      className: 'text-amber-600 dark:text-amber-400',
    };
  }
  if (status >= 500) {
    return {
      text: `${status} Error`,
      className: 'text-red-600 dark:text-red-400',
    };
  }
  return {
    text: `${status} Client`,
    className: 'text-slate-600 dark:text-slate-300',
  };
}

export function TrafficLogsView({
  routes,
  logs,
  loading,
  autoRefresh,
  onToggleAutoRefresh,
  onRefresh,
  onGoToTester,
}: TrafficLogsViewProps) {
  const [search, setSearch] = useState('');
  const [selectedSlug, setSelectedSlug] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (selectedSlug !== 'all' && entry.routeSlug !== selectedSlug) return false;
      if (statusFilter === 'forwarded' && (entry.status < 200 || entry.status >= 400)) return false;
      if (statusFilter === 'blocked' && ![401, 403, 429].includes(entry.status)) return false;
      if (statusFilter === 'errors' && entry.status < 500) return false;

      if (!q) return true;
      return (
        entry.path.toLowerCase().includes(q) ||
        entry.ip.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q) ||
        entry.routeSlug.toLowerCase().includes(q) ||
        entry.method.toLowerCase().includes(q)
      );
    });
  }, [logs, search, selectedSlug, statusFilter]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter path, IP, or note..."
              className="w-56 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <select
            aria-label="Filter by route"
            value={selectedSlug}
            onChange={(e) => setSelectedSlug(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="all">All routes</option>
            {routes.map((r) => (
              <option key={r.id} value={r.slug}>
                /r/{r.slug}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'forwarded', label: 'Forwarded' },
                { id: 'blocked', label: 'Blocked' },
                { id: 'errors', label: 'Errors' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleAutoRefresh}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              autoRefresh
                ? 'border-sky-500/40 bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            Auto-refresh: {autoRefresh ? 'On (5s)' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading && logs.length === 0 ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex h-10 items-center justify-between px-4">
                <div className="h-3 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {logs.length === 0 ? 'No proxied requests recorded yet' : 'No logs match your filter'}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {logs.length === 0
                ? 'Send a live request through one of your routes to inspect latency, status codes, and rate-limit events.'
                : 'Try clearing the search box or switching the status filter.'}
            </p>
            {logs.length === 0 && (
              <button
                type="button"
                onClick={onGoToTester}
                className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
              >
                Open Request Tester
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="h-10 px-4 font-medium">Timestamp</th>
                  <th className="h-10 px-4 font-medium">Route</th>
                  <th className="h-10 px-4 font-medium">Method</th>
                  <th className="h-10 px-4 font-medium">Path</th>
                  <th className="h-10 px-4 font-medium">Status</th>
                  <th className="h-10 px-4 font-medium text-right">Latency</th>
                  <th className="h-10 px-4 font-medium">Client IP</th>
                  <th className="h-10 px-4 font-medium">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredLogs.map((log) => {
                  const statusMeta = formatStatusLabel(log.status);
                  return (
                    <tr
                      key={log.id}
                      className="h-10 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <td className="px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {log.ts.slice(11, 19)} UTC
                      </td>
                      <td className="px-4 font-mono text-sky-600 dark:text-sky-400 whitespace-nowrap">
                        /r/{log.routeSlug}
                      </td>
                      <td className="px-4 font-mono font-medium text-slate-800 dark:text-slate-200">
                        {log.method}
                      </td>
                      <td className="max-w-xs truncate px-4 font-mono text-slate-700 dark:text-slate-300">
                        {log.path}
                      </td>
                      <td className={`px-4 font-mono font-semibold tabular-nums whitespace-nowrap ${statusMeta.className}`}>
                        {statusMeta.text}
                      </td>
                      <td className="px-4 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                        {log.ms} ms
                      </td>
                      <td className="px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {log.ip}
                      </td>
                      <td className="px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {log.note}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
