import { ArrowRight, KeyRound, Lock, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useRef, useState } from 'react';
import { api } from '../api';
import type { User } from '../types';

interface LandingAuthProps {
  onAuthenticated: (user: User) => void;
  onNavigate: (path: string) => void;
}

export function LandingAuth({ onAuthenticated, onNavigate }: LandingAuthProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const focusAuth = (nextMode: 'register' | 'login') => {
    setMode(nextMode);
    setError(null);
    emailInputRef.current?.focus();
    emailInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        mode === 'register'
          ? await api.register(email, password)
          : await api.login(email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            EdgeShield
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#architecture"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Architecture
            </a>
            <a
              href="#safeguards"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Safeguards
            </a>
            <a
              href="#pricing"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compliance
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => focusAuth('register')}
              className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-500 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        {/* Hero Split */}
        <section className="grid gap-12 py-14 lg:grid-cols-12 lg:items-stretch lg:py-20">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="text-xs font-medium text-sky-600 dark:text-sky-400">
                Inbound API Gateway · Reverse Proxy · Rate-Limit Firewall
              </p>
              <h1
                className="mt-4 max-w-2xl font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                Protect your backend APIs before spam traffic hits your bill.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Put a streaming reverse proxy in front of any microservice or AI endpoint in under a
                minute. Enforce sliding per-IP rate limits, block abusive addresses, require
                gateway keys, and inspect live request telemetry without modifying origin code.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => focusAuth('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Deploy Free Route
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#architecture"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Inspect Request Flow
                </a>
              </div>
            </div>

            {/* Grounded Mechanism Strip */}
            <div className="mt-12 grid grid-cols-1 gap-4 border-t border-slate-200 pt-8 dark:border-slate-800 sm:grid-cols-3">
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  10,000 / mo
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Free tier monthly request quota
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  60–1,000 RPM
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Sliding 60s per-IP rate window
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  0-Buffer
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Streaming HTTP/HTTPS pipe + DNS pin
                </p>
              </div>
            </div>
          </div>

          {/* Auth Card */}
          <div className="lg:col-span-5">
            <div className="flex h-full flex-col justify-between rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {mode === 'register' ? 'Create Gateway Account' : 'Sign In to Console'}
                  </h2>
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('register');
                        setError(null);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === 'register'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      Sign Up
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === 'login'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      Log In
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Work or Founder Email
                    </label>
                    <input
                      ref={emailInputRef}
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="founder@company.com"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      Password (8+ characters)
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={8}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {submitting
                      ? 'Authenticating...'
                      : mode === 'register'
                        ? 'Create Free Account'
                        : 'Sign In to Dashboard'}
                  </button>
                </form>
              </div>

              <p className="mt-6 border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Inbound routes must target backends you own or have permission to front. View{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/terms')}
                  className="underline hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Terms
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/abuse')}
                  className="underline hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  Abuse Policy
                </button>
                .
              </p>
            </div>
          </div>
        </section>

        {/* Architecture Mechanism Section */}
        <section
          id="architecture"
          className="border-t border-slate-200 py-14 dark:border-slate-800"
        >
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              How every inbound request is verified
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Traffic enters at <code className="text-sky-600 dark:text-sky-400">/r/:slug/*</code>{' '}
              and clears five deterministic gates before touching your upstream server.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                01. Monthly Quota
              </p>
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Hard Budget Cap
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Rejects overflow traffic with HTTP 429 once your account monthly quota is reached.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                02. Firewall &amp; Key
              </p>
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                IP Block &amp; Header Auth
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Pro routes drop blocked IPs with HTTP 403 and require a valid{' '}
                <code>x-gateway-key</code>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                03. Sliding Limit
              </p>
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Per-IP RPM Window
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Tracks client IP velocity in 60-second windows and returns{' '}
                <code>X-RateLimit-Remaining</code>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="font-mono text-xs font-semibold text-sky-600 dark:text-sky-400">
                04. DNS-Pinned Pipe
              </p>
              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Streaming Forward
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Resolves DNS at request time, rejects private IPs, and pipes payload streams with no
                buffering.
              </p>
            </div>
          </div>
        </section>

        {/* Safeguards */}
        <section
          id="safeguards"
          className="border-t border-slate-200 py-14 dark:border-slate-800"
        >
          <div className="grid gap-8 md:grid-cols-3">
            <div className="space-y-2">
              <ShieldCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Private-Network &amp; Metadata Blocking
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Every origin URL and resolved DNS record is checked against loopback, RFC1918,
                CGNAT, and cloud metadata ranges before opening a socket.
              </p>
            </div>
            <div className="space-y-2">
              <KeyRound className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Gateway Credential Isolation
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Gateway keys and dashboard session cookies are stripped at the edge before
                forwarding upstream, preventing credential leakage to origin hosts.
              </p>
            </div>
            <div className="space-y-2">
              <SlidersHorizontal className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                DNS-Rebinding Prevention
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Verified IP addresses are pinned directly onto the outbound HTTP/HTTPS socket lookup
                callback so hostnames cannot flip mid-flight.
              </p>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-t border-slate-200 py-14 dark:border-slate-800">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Transparent gateway limits
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Start free with one protected route, or upgrade to Pro when you need higher throughput
              and firewall controls.
            </p>
          </div>

          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Free
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    For early-stage teams &amp; prototypes
                  </p>
                </div>
                <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  $0<span className="text-xs font-normal text-slate-500">/mo</span>
                </p>
              </div>
              <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm dark:border-slate-800">
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Proxy routes</dt>
                  <dd className="font-mono font-medium tabular-nums">1 route</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Monthly request quota</dt>
                  <dd className="font-mono font-medium tabular-nums">10,000 req/mo</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Per-IP rate ceiling</dt>
                  <dd className="font-mono font-medium tabular-nums">Up to 60 RPM</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">IP blocklist &amp; gateway key</dt>
                  <dd className="text-slate-400">Not included</dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => focusAuth('register')}
                className="mt-6 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Start Free
              </button>
            </div>

            <div className="rounded-xl border border-sky-500/50 bg-white p-7 dark:border-sky-500/40 dark:bg-slate-900">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Pro
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    For scaling operations &amp; production APIs
                  </p>
                </div>
                <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  $19<span className="text-xs font-normal text-slate-500">/mo</span>
                </p>
              </div>
              <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm dark:border-slate-800">
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Proxy routes</dt>
                  <dd className="font-mono font-medium tabular-nums">10 routes</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Monthly request quota</dt>
                  <dd className="font-mono font-medium tabular-nums">1,000,000 req/mo</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">Per-IP rate ceiling</dt>
                  <dd className="font-mono font-medium tabular-nums">Up to 1,000 RPM</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-slate-400">IP blocklist &amp; gateway key</dt>
                  <dd className="inline-flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                    <Lock className="h-3.5 w-3.5" />
                    Included
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                onClick={() => focusAuth('register')}
                className="mt-6 w-full rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 transition-colors cursor-pointer"
              >
                Create Account &amp; Upgrade
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6">
          <p>EdgeShield Gateway · Pro plan $19/month recurring, cancel anytime.</p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/abuse')}
              className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Report Abuse / DMCA
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
