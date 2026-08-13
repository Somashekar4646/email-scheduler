import { Queue } from "bullmq";
import { connection } from "./connection";

export const EMAIL_QUEUE_NAME = "email-send";

export const emailQueue = new Queue(EMAIL_QUEUE_NAME, { connection });

export interface EmailJobData {
  emailJobId: string; // maps 1:1 to EmailJob.id in Postgres
  recipient: string;
  subject: string;
  body: string;
  senderEmail: string;
}

/**
 * Enqueue a single email as a BullMQ *delayed* job.
 *
 * Idempotency: we always pass `jobId: data.emailJobId`. BullMQ silently
 * ignores `add()` calls that reuse an existing, not-yet-completed jobId, so
 * re-running the scheduling logic (e.g. after a crash/restart, or a retry of
 * the HTTP request) can never create a duplicate send for the same row.
 */
export async function enqueueEmail(data: EmailJobData, sendAt: Date) {
  const delay = Math.max(0, sendAt.getTime() - Date.now());
  return emailQueue.add("send-email", data, {
    jobId: data.emailJobId,
    delay,
    attempts: 5,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: { age: 60 * 60 * 24 * 7 }, // keep 7 days for dashboard/debugging
    removeOnFail: false,
  });
}

/** Re-delay an existing job (used when the hourly cap for a sender is hit). */
export async function rescheduleEmail(emailJobId: string, sendAt: Date) {
  const job = await emailQueue.getJob(emailJobId);
  if (!job) return null;
  const delay = Math.max(0, sendAt.getTime() - Date.now());
  await job.changeDelay(delay);
  return job;
}
