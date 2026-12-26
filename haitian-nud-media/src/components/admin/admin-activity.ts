const API_BASE = "https://api.haitiannud.com";

export interface AdminActivityPayload {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordAdminActivity(
  token: string,
  payload: AdminActivityPayload
): Promise<void> {
  if (!token) return;
  try {
    await fetch(`${API_BASE}/api/admin/activity`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking audit trail helper
  }
}
