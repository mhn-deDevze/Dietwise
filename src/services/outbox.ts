/**
 * Offline outbox: writes that fail because the phone is offline (or the server
 * is briefly down) are saved on the device and sent again later, in order.
 *
 * Every queued call is safe to repeat: createMeal uses the client's meal id
 * (a repeat answers already-exists), deleteMeal answers not-found, and the
 * water/weight/fasting logs overwrite the entry for their date.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { callFn } from './functionsClient';

export type OutboxFn = 'createMeal' | 'deleteMeal' | 'logWater' | 'logWeight' | 'logFasting';

export interface OutboxJob {
  id: string;
  uid: string;
  fn: OutboxFn;
  data: Record<string, unknown>;
  queuedAt: string;
  attempts: number;
}

const KEY = 'dietwise.outbox.v1';
const MAX_JOBS = 500;
const MAX_ATTEMPTS = 50;

let jobs: OutboxJob[] = [];
let loaded = false;
let flushing: Promise<void> | null = null;
const listeners = new Set<(jobs: OutboxJob[]) => void>();
let resultHandler: ((fn: OutboxFn, result: unknown) => void) | null = null;

async function load(): Promise<void> {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    jobs = Array.isArray(parsed) ? (parsed as OutboxJob[]) : [];
  } catch {
    jobs = [];
  }
  loaded = true;
}

async function save(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(jobs));
  } catch {
    // Storage full or unavailable: the jobs stay in memory for this session.
  }
  const snapshot = [...jobs];
  listeners.forEach((l) => l(snapshot));
}

function errorCode(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
}

/**
 * True when a call failed for want of a connection, not because it was refused.
 * The Firebase callable client reports a failed fetch as "internal".
 */
export function isOfflineError(err: unknown): boolean {
  const code = errorCode(err);
  return (
    code === 'functions/unavailable' ||
    code === 'functions/deadline-exceeded' ||
    code === 'functions/internal' ||
    /network|offline|fetch/i.test(err instanceof Error ? err.message : '')
  );
}

/** A repeat of a call the server already applied. */
function isAlreadyApplied(fn: OutboxFn, err: unknown): boolean {
  const code = errorCode(err);
  return (
    (fn === 'createMeal' && code === 'functions/already-exists') ||
    (fn === 'deleteMeal' && code === 'functions/not-found')
  );
}

export async function enqueue(uid: string, fn: OutboxFn, data: Record<string, unknown>): Promise<void> {
  await load();
  // Water, weight and fasting logs keep only the newest value per date.
  if (fn === 'logWater' || fn === 'logWeight' || fn === 'logFasting') {
    jobs = jobs.filter((j) => !(j.uid === uid && j.fn === fn && j.data.date === data.date));
  }
  // Deleting a meal that never reached the server just cancels it.
  if (fn === 'deleteMeal') {
    const pending = jobs.findIndex((j) => j.uid === uid && j.fn === 'createMeal' && j.data.mealId === data.mealId);
    if (pending >= 0) {
      jobs.splice(pending, 1);
      await save();
      return;
    }
  }
  jobs.push({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    uid,
    fn,
    data,
    queuedAt: new Date().toISOString(),
    attempts: 0,
  });
  if (jobs.length > MAX_JOBS) jobs = jobs.slice(jobs.length - MAX_JOBS);
  await save();
}

/**
 * Calls the server now; if the phone is offline, queues the call instead and
 * resolves with { queued: true } so the app can carry on.
 */
export async function callOrQueue<TRes>(
  uid: string,
  fn: OutboxFn,
  data: Record<string, unknown>
): Promise<{ queued: true } | { queued: false; result: TRes }> {
  await load();
  // Keep order: if older writes are still waiting, this one waits behind them.
  if (jobs.some((j) => j.uid === uid)) {
    await enqueue(uid, fn, data);
    void flushOutbox(uid);
    return { queued: true };
  }
  try {
    const result = await callFn<Record<string, unknown>, TRes>(fn, data);
    return { queued: false, result };
  } catch (err) {
    if (isAlreadyApplied(fn, err)) return { queued: false, result: {} as TRes };
    if (!isOfflineError(err)) throw err;
    await enqueue(uid, fn, data);
    return { queued: true };
  }
}

/** Sends queued writes for this user, oldest first, and stops at the first offline failure. */
export function flushOutbox(uid: string | null | undefined): Promise<void> {
  if (!uid) return Promise.resolve();
  if (flushing) return flushing;
  flushing = (async () => {
    await load();
    while (true) {
      const job = jobs.find((j) => j.uid === uid);
      if (!job) break;
      try {
        const result = await callFn<Record<string, unknown>, unknown>(job.fn, job.data);
        jobs = jobs.filter((j) => j.id !== job.id);
        await save();
        resultHandler?.(job.fn, result);
      } catch (err) {
        if (isAlreadyApplied(job.fn, err)) {
          jobs = jobs.filter((j) => j.id !== job.id);
          await save();
          continue;
        }
        if (isOfflineError(err) && job.attempts < MAX_ATTEMPTS) {
          job.attempts += 1;
          await save();
          break;
        }
        // Refused by the server (bad data, signed out) or retried too often: drop it.
        console.warn(`Outbox dropped ${job.fn}:`, err);
        jobs = jobs.filter((j) => j.id !== job.id);
        await save();
      }
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export async function pendingJobs(uid: string | null | undefined): Promise<OutboxJob[]> {
  await load();
  return uid ? jobs.filter((j) => j.uid === uid) : [];
}

/** Clears this user's queue, e.g. when the account is deleted. */
export async function clearOutbox(uid?: string): Promise<void> {
  await load();
  jobs = uid ? jobs.filter((j) => j.uid !== uid) : [];
  await save();
}

export function subscribeOutbox(listener: (jobs: OutboxJob[]) => void): () => void {
  listeners.add(listener);
  void load().then(() => listener([...jobs]));
  return () => listeners.delete(listener);
}

/** Called with each server reply when a queued job finally goes through. */
export function setOutboxResultHandler(handler: ((fn: OutboxFn, result: unknown) => void) | null): void {
  resultHandler = handler;
}
