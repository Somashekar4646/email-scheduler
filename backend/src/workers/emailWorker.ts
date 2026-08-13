import "dotenv/config";
import { Worker, Job, UnrecoverableError } from "bullmq";
import { connection } from "../queue/connection";
import { EMAIL_QUEUE_NAME, EmailJobData, enqueueEmail } from "../queue/emailQueue";
import { tryConsumeSlot } from "../queue/rateLimiter";
import { sendMail } from "../mail/mailer";
import { prisma } from "../db";
import { config } from "../config";

/**
 * Special "reschedule" signal: thrown when the sender's hourly cap is hit.
 * We catch it below and re-delay the job into the next hour window instead
 * of letting BullMQ treat it as a normal failure/retry (which would consume
 * one of the job's limited `attempts` and apply exponential backoff).
 */
class RateLimitedError extends Error {
  constructor(public nextWindowStart: number) {
    super("Hourly rate limit reached for sender");
  }
}

async function processJob(job: Job<EmailJobData>) {
  const { emailJobId, recipient, subject, body, senderEmail } = job.data;

  // Idempotency guard: if this row is already SENT (e.g. the process crashed
  // right after sending but before BullMQ marked the job complete, and it
  // got retried), skip re-sending.
  const record = await prisma.emailJob.findUnique({ where: { id: emailJobId } });
  if (!record) throw new UnrecoverableError(`EmailJob ${emailJobId} not found`);
  if (record.status === "SENT") return;

  await prisma.emailJob.update({
    where: { id: emailJobId },
    data: { status: "PROCESSING", attempts: { increment: 1 } },
  });

  const batch = await prisma.batch.findUnique({ where: { id: record.batchId } });
  const hourlyLimit = batch?.hourlyLimit ?? config.worker.defaultMaxEmailsPerHour;

  const { allowed, nextWindowStart } = await tryConsumeSlot(senderEmail, hourlyLimit);
  if (!allowed) {
    throw new RateLimitedError(nextWindowStart);
  }

  try {
    const result = await sendMail({
      from: senderEmail,
      to: recipient,
      subject,
      html: body,
    });

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: "SENT",
        sentAt: new Date(),
        previewUrl: result.previewUrl || null,
        error: null,
      },
    });
  } catch (err: any) {
    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: { status: "FAILED", error: String(err?.message ?? err) },
    });
    throw err; // let BullMQ's retry/backoff handle transient SMTP errors
  }
}

const worker = new Worker<EmailJobData>(
  EMAIL_QUEUE_NAME,
  async (job) => {
    try {
      await processJob(job);
    } catch (err) {
      if (err instanceof RateLimitedError) {
        // Push this job into the next hour window and try again then,
        // preserving its place in line (order-of-scheduling) as closely as
        // BullMQ's delayed-job ordering allows. This does NOT count against
        // `attempts`, and the row's DB status is left as-is (SCHEDULED-ish)
        // rather than FAILED.
        await prisma.emailJob.update({
          where: { id: job.data.emailJobId },
          data: { status: "RATE_LIMITED" },
        });
        await job.changeDelay(Math.max(0, err.nextWindowStart - Date.now()));
        return;
      }
      throw err;
    }
  },
  {
    connection,
    concurrency: config.worker.concurrency,
    // Global minimum delay between sends. BullMQ's rate limiter applies to
    // the whole queue (max jobs per duration), which is the simplest way to
    // guarantee a floor between *any* two sends across all workers. If you
    // need a per-sender minimum delay instead of a global one, swap this for
    // a Redis lock/timestamp check inside processJob (same pattern as
    // rateLimiter.ts, keyed by sender instead of by sender+hour).
    limiter: {
      max: 1,
      duration: config.worker.defaultMinDelayMs,
    },
  }
);

worker.on("completed", (job) => {
  console.log(`[worker] sent email job ${job.id}`);
});

worker.on("failed", (job, err) => {
  console.error(`[worker] job ${job?.id} failed:`, err.message);
});

console.log(
  `[worker] started with concurrency=${config.worker.concurrency}, minDelayMs=${config.worker.defaultMinDelayMs}`
);

export default worker;
