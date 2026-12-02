type AccountAuditSource = {
  action: string;
  payload?: Record<string, unknown>;
  payload_json?: string;
};

export function accountAuditSummary(entry: AccountAuditSource): string {
  let payload = entry.payload;
  if (!payload && entry.payload_json) {
    try {
      const parsed: unknown = JSON.parse(entry.payload_json);
      payload = parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? parsed as Record<string, unknown>
        : {};
    } catch {
      payload = {};
    }
  }
  payload ??= {};
  if (entry.action === "updated" && payload.money_changes && typeof payload.money_changes === "object" && !Array.isArray(payload.money_changes)) {
    const changes = payload.money_changes as Record<string, unknown>;
    const labels = { current_balance: "Current balance", pending_withdrawal_amount: "Pending withdrawal" } as const;
    const parts = (Object.keys(labels) as Array<keyof typeof labels>).flatMap(field => {
      const change = changes[field];
      if (!change || typeof change !== "object" || Array.isArray(change)) return [];
      const values = change as Record<string, unknown>;
      const amount = (raw: unknown) => {
        const displayed = accountMoneyDisplayValue(typeof raw === "string" ? raw : "");
        return displayed === "Unavailable" ? displayed : `£ ${displayed}`;
      };
      return [`${labels[field]}: ${amount(values.before)} → ${amount(values.after)}`];
    });
    if (parts.length) {
      const actor = typeof payload.actor === "string" && payload.actor.trim() ? ` Recorded by ${payload.actor.trim()}.` : "";
      const source = payload.source === "account-editor" ? " Source: Account editor." : "";
      return `${parts.join("; ")}.${source}${actor}`;
    }
  }
  if (Object.prototype.hasOwnProperty.call(payload, "commission_rate")) {
    const raw = String(payload.commission_rate ?? "").trim();
    if (!raw) return "Base commission recorded as unavailable.";
    const value = Number(raw);
    if (Number.isFinite(value)) return `Base commission set to ${(value * 100).toFixed(2)}%.`;
  }
  if (entry.action === "created" || entry.action === "onboarded") return "Account added to this Profile.";
  if (entry.action === "seeded") return "Synthetic Account fixture created.";
  return "Account details updated.";
}
import { accountMoneyDisplayValue } from "./account-money";


export function formatAccountAuditTime(value: string): string {
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return "Time unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "long", day: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short",
  }).format(instant);
}
