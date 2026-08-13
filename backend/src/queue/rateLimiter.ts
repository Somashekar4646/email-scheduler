import { connection } from "./connection";

/**
 * Per-sender, per-hour-window send counter backed by Redis.
 *
 * Key shape: rl:{senderEmail}:{hourWindowStartEpochMs}
 * - INCR is atomic, so concurrent workers never double-count.
 * - The key expires on its own ~2 windows later, so we never need cleanup.
 *
 * This is intentionally a *fixed* hour window (not a rolling one): it's
 * simple to reason about, cheap (one Redis key per sender per hour), and
 * matches how the spec is phrased ("emails per hour"). Trade-off: a sender
 * could in theory send `limit` emails at 12:59 and another `limit` at 13:01,
 * i.e. bursts near window boundaries aren't smoothed. A rolling/sliding
 * window (sorted-set of timestamps) would fix that at the cost of more
 * Redis memory + a slightly more expensive check; noted here as a possible
 * upgrade rather than implemented, to keep the hot path (one INCR) fast.
 */

function hourWindowStart(date: Date): number {
  const d = new Date(date);
  d.setMinutes(0, 0, 0);
  return d.getTime();
}

function keyFor(senderEmail: string, windowStart: number) {
  return `rl:${senderEmail}:${windowStart}`;
}

/** Returns true if sending now would stay within `limit` for this sender's current hour window. */
export async function tryConsumeSlot(
  senderEmail: string,
  limit: number
): Promise<{ allowed: boolean; nextWindowStart: number }> {
  const now = new Date();
  const windowStart = hourWindowStart(now);
  const key = keyFor(senderEmail, windowStart);

  const count = await connection.incr(key);
  if (count === 1) {
    // first increment in this window -> set expiry (2h safety margin)
    await connection.expire(key, 2 * 60 * 60);
  }

  if (count > limit) {
    // We over-incremented; roll it back so it doesn't permanently skew the
    // count for this window (other jobs may still have room).
    await connection.decr(key);
    return { allowed: false, nextWindowStart: windowStart + 60 * 60 * 1000 };
  }

  return { allowed: true, nextWindowStart: windowStart };
}

export async function currentCount(senderEmail: string): Promise<number> {
  const windowStart = hourWindowStart(new Date());
  const val = await connection.get(keyFor(senderEmail, windowStart));
  return val ? Number(val) : 0;
}
