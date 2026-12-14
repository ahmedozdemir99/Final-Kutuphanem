import type { Express } from 'express';

type PushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

type RequestOptions = {
  TTL?: number;
  urgency?: string;
  timeout?: number;
};

type ReminderOptions = {
  publicKey: string;
  initialRows?: unknown[];
  persist: (rows: unknown[]) => void;
  send: (subscription: PushSubscription, payload: string, options: RequestOptions) => Promise<unknown>;
  clock?: () => Date;
  interval?: typeof setInterval;
};

export function mountPushRoutes(app: Express, options: ReminderOptions): {
  tick: () => Promise<void>;
  stop: () => void;
};
