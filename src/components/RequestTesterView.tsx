import { Play, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProxyRoute } from '../types';

interface RequestTesterViewProps {
  routes: ProxyRoute[];
  initialSlug?: string | null;
  onRequestComplete: () => Promise<void>;
  onCreateRouteClick: () => void;
}

interface ProbeResponse {
  index: number;
  status: number;
  ms: number;
  rateLimit: string | null;
  rateRemaining: string | null;
  retryAfter: string | null;
  proxiedBy: string | null;
  body: string;
}

export function RequestTesterView({
  routes,
  initialSlug,
  onRequestComplete,
  onCreateRouteClick,
}: RequestTesterViewProps) {
  const [slug, setSlug] = useState<string>(initialSlug || routes[0]?.slug || '');
  const [method, setMethod] = useState<'GET' | 'POST' | 'PUT' | 'DELETE'>('GET');
  const [subPath, setSubPath] = useState('/get');
  const [gatewayKey, setGatewayKey] = useState('');
  const [bodyText, setBodyText] = useState('{"hello":"edgeshield"}');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<ProbeResponse[]>([]);

  useEffect(() => {
    if (initialSlug && routes.some((r) => r.slug === initialSlug)) {
      setSlug(initialSlug);
    } else if ((!slug || !routes.some((r) => r.slug === slug)) && routes.length > 0) {
      setSlug(routes[0].slug);
    }
  }, [initialSlug, routes, slug]);

  const activeRoute = routes.find((r) => r.slug === slug) || null;

  async function fireOnce(index: number): Promise<ProbeResponse> {
    const cleanPath = subPath.startsWith('/') ? subPath : `/${subPath}`;
    const targetUrl = `/r/${slug}${cleanPath}`;
    const headers: Record<string, string> = {};
    if (gatewayKey.trim()) {
      headers['x-gateway-key'] = gatewayKey.trim();
    }
    if (method !== 'GET' && method !== 'DELETE') {
      headers['Content-Type'] = 'application/json';
    }

    const start = performance.now();
    const res = await fetch(targetUrl, {
      method,
      headers,
      body: method === 'GET' || method === 'DELETE' ? undefined : bodyText,
      credentials: 'omit',
    });
    const elapsed = Math.round(performance.now() - start);
    const text = await res.text();

    let formattedBody = text;
    try {
      formattedBody = JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      // Leave plain text as-is
    }

    return {
      index,
      status: res.status,
      ms: elapsed,
      rateLimit: res.headers.get('X-RateLimit-Limit'),
      rateRemaining: res.headers.get('X-RateLimit-Remaining'),
      retryAfter: res.headers.get('Retry-After'),
      proxiedBy: res.headers.get('X-Proxied-By'),
      body: formattedBody.slice(0, 4000),
    };
  }

  async function handleRun(count: number) {
    if (!slug) return;
    setRunning(true);
    const collected: ProbeResponse[] = [];
    try {
      for (let i = 1; i <= count; i++) {
        const res = await fireOnce(i);
        collected.push(res);
        setResults([...collected]);
      }
      await onRequestComplete();
    } finally {
      setRunning(false);
    }
  }

  if (routes.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Deploy a proxy route first
        </h3>
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          Create a route pointing to an upstream endpoint (for example,{' '}
          <code>https://httpbin.org</code>) to inspect live responses and rate-limit headers.
        </p>
        <button
          type="button"
          onClick={onCreateRouteClick}
          className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
        >
          Create First Route
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Request Builder */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Live Proxy Probe
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Sends real HTTP traffic through your EdgeShield route to verify origin responses and
            rate-limiting headers.
          </p>
        </div>

        <div>
          <label
            htmlFor="tester-route"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Target Route
          </label>
          <select
            id="tester-route"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            {routes.map((r) => (
              <option key={r.id} value={r.slug}>
                /r/{r.slug} ({r.originUrl})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label
              htmlFor="tester-method"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Method
            </label>
            <select
              id="tester-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as 'GET' | 'POST' | 'PUT' | 'DELETE')}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
          </div>
          <div className="col-span-2">
            <label
              htmlFor="tester-path"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Upstream Path
            </label>
            <input
              id="tester-path"
              type="text"
              value={subPath}
              onChange={(e) => setSubPath(e.target.value)}
              placeholder="/get"
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="tester-key"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              x-gateway-key Header (Optional)
            </label>
            {activeRoute?.gatewayKey && (
              <button
                type="button"
                onClick={() => setGatewayKey(activeRoute.gatewayKey)}
                className="text-xs font-medium text-sky-600 hover:text-sky-500 dark:text-sky-400 cursor-pointer"
              >
                Use route key
              </button>
            )}
          </div>
          <input
            id="tester-key"
            type="text"
            value={gatewayKey}
            onChange={(e) => setGatewayKey(e.target.value)}
            placeholder="Leave blank if no gateway key is required"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        {(method === 'POST' || method === 'PUT') && (
          <div>
            <label
              htmlFor="tester-body"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              JSON Request Body
            </label>
            <textarea
              id="tester-body"
              rows={4}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={running}
            onClick={() => handleRun(1)}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" />
            {running ? 'Sending...' : 'Send Request'}
          </button>
          <button
            type="button"
            disabled={running}
            onClick={() => handleRun(5)}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Zap className="h-3.5 w-3.5" />
            5x Burst Test
          </button>
        </div>

        {activeRoute && (
          <p className="border-t border-slate-200 pt-3 font-mono text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            cURL: curl -i {window.location.origin}/r/{activeRoute.slug}
            {subPath.startsWith('/') ? subPath : `/${subPath}`}
          </p>
        )}
      </div>

      {/* Response Inspector */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
        <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Response &amp; Rate-Limit Headers
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Inspect HTTP status, remaining sliding-window quota, and streamed upstream output.
          </p>
        </div>

        {results.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            Send a request or run a 5x burst test to inspect live gateway headers.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    <th className="h-9 px-3 font-medium">#</th>
                    <th className="h-9 px-3 font-medium">HTTP Status</th>
                    <th className="h-9 px-3 font-medium text-right">Latency</th>
                    <th className="h-9 px-3 font-medium text-right">Remaining</th>
                    <th className="h-9 px-3 font-medium">Proxy Header</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {results.map((r) => (
                    <tr key={r.index} className="h-9">
                      <td className="px-3 font-mono tabular-nums text-slate-500">{r.index}</td>
                      <td
                        className={`px-3 font-mono font-semibold tabular-nums ${
                          r.status >= 200 && r.status < 400
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : r.status === 429 || r.status === 403 || r.status === 401
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {r.status}
                      </td>
                      <td className="px-3 text-right font-mono tabular-nums">{r.ms} ms</td>
                      <td className="px-3 text-right font-mono tabular-nums">
                        {r.rateRemaining !== null && r.rateLimit !== null
                          ? `${r.rateRemaining} / ${r.rateLimit}`
                          : '—'}
                      </td>
                      <td className="px-3 font-mono text-slate-500 dark:text-slate-400">
                        {r.proxiedBy || (r.retryAfter ? `Retry-After: ${r.retryAfter}s` : 'Gateway')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                Latest Response Body (Probe #{results[results.length - 1].index})
              </p>
              <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                {results[results.length - 1].body || '(empty response body)'}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
