import { ArrowLeft } from 'lucide-react';
import type { LegalDoc } from '../types';

interface LegalPageProps {
  doc: LegalDoc;
  onNavigate: (path: string) => void;
}

export function LegalPage({ doc, onNavigate }: LegalPageProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            EdgeShield
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 ${
                doc === 'terms' ? 'text-sky-600 dark:text-sky-400 font-semibold' : ''
              }`}
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 ${
                doc === 'privacy' ? 'text-sky-600 dark:text-sky-400 font-semibold' : ''
              }`}
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/abuse')}
              className={`whitespace-nowrap shrink-0 cursor-pointer hover:text-slate-900 dark:hover:text-slate-100 ${
                doc === 'abuse' ? 'text-sky-600 dark:text-sky-400 font-semibold' : ''
              }`}
            >
              Abuse &amp; DMCA
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Console
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-12">
        {doc === 'terms' && (
          <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Compliance · Effective November 2026
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Terms of Service
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              EdgeShield provides an inbound API gateway, reverse proxy, rate-limiting engine, and
              traffic firewall for backend services you own or are explicitly authorized to protect.
            </p>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                1. Permitted Inbound Proxy Use
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                You may only configure proxy routes pointing to origin servers, APIs, and web
                applications that you own or have explicit written authorization from the system
                owner to front. Attempting to bypass network boundaries, probe internal metadata
                endpoints, conduct denial-of-service amplification, or proxy unauthorized third-party
                sites results in immediate route suspension and account termination.
              </p>
            </section>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                2. Quotas, Billing &amp; Cancellation
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Free accounts include 1 proxy route and up to 10,000 forwarded requests per calendar
                month. Pro subscriptions are billed at $19/month for up to 10 routes, 1,000,000
                requests per month, IP blocklists, and required gateway API keys. Subscriptions
                renew monthly and can be canceled in one click via the Billing Portal.
              </p>
            </section>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                3. Operator Details
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Before launching publicly in production, replace your business legal entity name,
                registered address, and support contact email in your published legal notices.
              </p>
            </section>
          </article>
        )}

        {doc === 'privacy' && (
          <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Data Handling · Effective November 2026
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Privacy Policy
              </h1>
            </div>
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                1. Account &amp; Route Configuration Data
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                EdgeShield stores your account email address, salted scrypt password hash, configured
                proxy route origins, rate-limit thresholds, IP blocklists, and monthly request
                counters solely to operate the gateway service.
              </p>
            </section>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                2. Zero Payload Buffering &amp; Ephemeral Telemetry
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Proxied HTTP request and response bodies stream directly between clients and your
                origin without being logged or persisted to disk. Only transient metadata (timestamp,
                HTTP method, request path, status code, latency in milliseconds, and client IP) is
                held in an in-memory rolling buffer (up to 50 recent events per route) for live
                diagnostics and per-IP rate limiting.
              </p>
            </section>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                3. Payment Processing
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Card details and subscription billing records are processed directly by Stripe.
                EdgeShield stores only your Stripe customer identifier and active plan tier.
              </p>
            </section>
          </article>
        )}

        {doc === 'abuse' && (
          <article className="space-y-6 rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Trust &amp; Safety · DMCA Safe Harbor
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Abuse &amp; DMCA Reporting
              </h1>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              EdgeShield strictly prohibits unauthorized proxying, automated scraping, phishing,
              malware distribution, and copyright infringement. Every route is restricted from
              targeting private or cloud-metadata IP ranges at request resolution time.
            </p>
            <section className="space-y-2 border-t border-slate-200 pt-5 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Submitting a Takedown or Abuse Notice
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                If you believe an EdgeShield gateway endpoint (<code className="text-sky-600 dark:text-sky-400">/r/:slug</code>) is fronting a backend without authorization or facilitating infringement, send a written notice including the exact gateway URL, UTC timestamps, and proof of domain/origin ownership to your designated Abuse &amp; DMCA Agent address.
              </p>
            </section>
          </article>
        )}
      </main>
    </div>
  );
}
