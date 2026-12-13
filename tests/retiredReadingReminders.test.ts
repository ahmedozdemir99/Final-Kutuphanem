import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContext, runInContext } from 'node:vm';
import fs from 'node:fs';
import { mountRetiredReadingReminders } from '../src/server/retiredReadingReminders';
test('old reminder routes cannot start push; unsubscription remains available', () => {
  const calls: Record<string, (...args: any[]) => void> = {};
  mountRetiredReadingReminders({all(paths: string|string[], fn: (...args: any[]) => void) {
    for (const path of [paths].flat()) calls[path] = fn;
  }} as any);
  for (const [url, expected] of [['/api/push-public-key',410],['/api/save-subscription',410],['/api/send-test-push',410],['/api/remove-subscription',200]] as const) {
    let status = 0, body: any;
    calls[url]({}, {setHeader() {},status(v: number) { status=v;return this; },json(v: any) { body=v; }});
    assert.equal(status,expected);
    assert.equal(body.enabled,false);
  }
});
test('legacy push deactivates the library subscription without displaying notifications', async () => {
  let unsubscribe=0, dismissed=0, unrelated=0;
  const handlers: Record<string,(event:any)=>void> = {};
  const self = {addEventListener(k:string,v:(event:any)=>void) {handlers[k]=v;}, registration: {
    pushManager:{ async getSubscription() { return {async unsubscribe() {unsubscribe++;}}; }},
    async getNotifications(){return [{tag:'reading-reminder-1',close(){dismissed++;}},{tag:'unknown',close(){unrelated++;}}];},
    showNotification(){assert.fail('retired worker must never show a notification');}
  }};
  runInContext(fs.readFileSync(new URL('../public/notifications-sw.js',import.meta.url),'utf8'),createContext({self}));
  for (const k of ['activate','push']) { let completion: Promise<unknown>|undefined;handlers[k]({waitUntil(p:Promise<unknown>){completion=p;}});await completion; }
  assert.equal(unsubscribe,2);assert.equal(dismissed,2);assert.equal(unrelated,0);
});
