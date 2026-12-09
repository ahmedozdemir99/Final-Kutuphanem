import type { Express } from 'express';
import type { PushSubscription, RequestOptions } from 'web-push';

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
