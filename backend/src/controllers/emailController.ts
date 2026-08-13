import { Request, Response } from "express";
import { z } from "zod";
import { v4 as uuid } from "uuid";
import { prisma } from "../db";
import { extractEmails } from "../utils/csvParser";
import { enqueueEmail } from "../queue/emailQueue";
import { config } from "../config";

export async function parseLeads(req: Request, res: Response) {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const emails = extractEmails(req.file.buffer);
  res.json({ count: emails.length, emails });
}

const scheduleSchema = z.object({
  subject: z.string().min(1),
  body: z.string().min(1),
  senderEmail: z.string().email(),
  startTime: z.string().datetime().or(z.string().min(1)), // ISO string from <input type=datetime-local>
  delayMs: z.coerce.number().int().min(0).default(config.worker.defaultMinDelayMs),
  hourlyLimit: z.coerce
    .number()
    .int()
    .min(1)
    .default(config.worker.defaultMaxEmailsPerHour),
  recipients: z.array(z.string().email()).min(1),
});

export async function scheduleBatch(req: Request, res: Response) {
  const parsed = scheduleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }
  const { subject, body, senderEmail, delayMs, hourlyLimit, recipients } =
    parsed.data;
  const startTime = new Date(parsed.data.startTime);
  if (Number.isNaN(startTime.getTime())) {
    return res.status(400).json({ error: "Invalid startTime" });
  }

  const batch = await prisma.batch.create({
    data: {
      id: uuid(),
      subject,
      body,
      senderEmail,
      startTime,
      delayMs,
      hourlyLimit,
      createdBy: req.user?.email,
    },
  });

  // Stagger recipients by `delayMs` starting at `startTime`. This gives each
  // job a distinct, ordered send time up front; the worker's rate limiter
  // and hourly cap still apply on top of this at send time.
  const created = await prisma.$transaction(
    recipients.map((recipient, i) =>
      prisma.emailJob.create({
        data: {
          id: uuid(),
          batchId: batch.id,
          recipient,
          subject,
          body,
          senderEmail,
          scheduledFor: new Date(startTime.getTime() + i * delayMs),
        },
      })
    )
  );

  for (const row of created) {
    await enqueueEmail(
      {
        emailJobId: row.id,
        recipient: row.recipient,
        subject: row.subject,
        body: row.body,
        senderEmail: row.senderEmail,
      },
      row.scheduledFor
    );
  }

  res.status(201).json({ batchId: batch.id, scheduled: created.length });
}

export async function listScheduled(_req: Request, res: Response) {
  const rows = await prisma.emailJob.findMany({
    where: { status: { in: ["SCHEDULED", "PROCESSING", "RATE_LIMITED"] } },
    orderBy: { scheduledFor: "asc" },
  });
  res.json({ emails: rows });
}

export async function listSent(_req: Request, res: Response) {
  const rows = await prisma.emailJob.findMany({
    where: { status: { in: ["SENT", "FAILED"] } },
    orderBy: [{ sentAt: "desc" }, { updatedAt: "desc" }],
  });
  res.json({ emails: rows });
}
