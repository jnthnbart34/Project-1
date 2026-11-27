export type PlanTier = 'free' | 'pro';

export interface PlanLimits {
  maxRoutes: number;
  monthlyRequests: number;
  maxRpm: number;
}

export interface User {
  id: string;
  email: string;
  plan: PlanTier;
  usageMonth: string;
  monthlyRequests: number;
  limits: PlanLimits;
  hasStripeCustomer: boolean;
}

export interface RouteStats {
  forwarded: number;
  blocked: number;
  errors: number;
}

export interface ProxyLogEntry {
  id: string;
  routeId: string;
  routeSlug: string;
  ts: string;
  method: string;
  path: string;
  status: number;
  ms: number;
  ip: string;
  note: string;
}

export interface ProxyRoute {
  id: string;
  userId: string;
  slug: string;
  originUrl: string;
  rateLimitRpm: number;
  blockedIps: string[];
  gatewayKey: string;
  stats: RouteStats;
  createdAt: string;
  logs: ProxyLogEntry[];
}

export type ConsoleTab = 'routes' | 'logs' | 'tester' | 'billing';
export type LegalDoc = 'terms' | 'privacy' | 'abuse';

export interface AlertBanner {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
