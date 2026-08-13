export type EmailStatus =
  | "SCHEDULED"
  | "PROCESSING"
  | "SENT"
  | "FAILED"
  | "RATE_LIMITED";

export interface EmailRow {
  id: string;
  batchId: string;
  recipient: string;
  subject: string;
  senderEmail: string;
  scheduledFor: string;
  status: EmailStatus;
  sentAt: string | null;
  previewUrl: string | null;
  error: string | null;
}

export interface SessionUser {
  email: string;
  name: string;
  picture?: string;
}
