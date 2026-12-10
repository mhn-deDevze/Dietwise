/**
 * Client-side Rate Limiter
 *
 * Tracks local execution timestamps to prevent accidental
 * API spamming natively from the UI.
 */

interface RateLimitTracker {
  timestamps: number[];
}

const limits = new Map<string, RateLimitTracker>();

export class RateLimitError extends Error {
  constructor(message: string = 'Too many requests. Please try again later.') {
    super(message);
    this.name = 'RateLimitError';
  }
}

/**
 * Checks if the action can proceed. Throws RateLimitError if limit is reached.
 * 
 * @param actionKey - Unique string identifying the action/endpoint
 * @param maxRequests - Maximum number of requests allowed in the window
 * @param windowMs - Time window in milliseconds (e.g., 60000 for 1 min)
 */
export function enforceRateLimit(actionKey: string, maxRequests: number, windowMs: number): void {
  const now = Date.now();
  
  if (!limits.has(actionKey)) {
    limits.set(actionKey, { timestamps: [] });
  }

  const tracker = limits.get(actionKey)!;

  // Cleanup timestamps older than the window
  tracker.timestamps = tracker.timestamps.filter(time => now - time < windowMs);

  // If hitting capacity, block it
  if (tracker.timestamps.length >= maxRequests) {
    throw new RateLimitError();
  }

  // Record this request
  tracker.timestamps.push(now);
}
