export const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ? JSON.stringify(body.error) : res.statusText);
  }
  return res.json();
}

export const api = {
  me: () => request<{ user: import("../types").SessionUser }>("/api/auth/me"),
  logout: () => request("/api/auth/logout", { method: "POST" }),
  googleLoginUrl: () => `${API_BASE}/api/auth/google`,

  scheduled: () =>
    request<{ emails: import("../types").EmailRow[] }>("/api/emails/scheduled"),
  sent: () => request<{ emails: import("../types").EmailRow[] }>("/api/emails/sent"),

  parseLeads: async (file: File) => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/api/emails/parse-leads`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
    if (!res.ok) throw new Error("Failed to parse leads file");
    return res.json() as Promise<{ count: number; emails: string[] }>;
  },

  schedule: (payload: {
    subject: string;
    body: string;
    senderEmail: string;
    startTime: string;
    delayMs: number;
    hourlyLimit: number;
    recipients: string[];
  }) =>
    request<{ batchId: string; scheduled: number }>("/api/emails/schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
