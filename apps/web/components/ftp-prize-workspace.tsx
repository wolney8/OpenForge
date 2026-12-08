"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { DesignPageHead } from "@/components/design-ledger-screen";
import { FinancialValue } from "@/components/financial-value";
import { apiBaseUrl } from "@/lib/api";
import { invalidateCachedJson } from "@/lib/client-json-cache";

type PrizeType = "withdrawable_cash" | "free_bet_token" | "restricted_bonus" | "unknown";
type Status = "pending" | "unverified" | "credited" | "retracted";
type Prize = {
  prize_id: string; profile_id: string; bookmaker: string; game_round: string; score: string;
  prize_type: PrizeType; amount: string | null; award_date: string; credit_status: Status;
  credit_date: string | null; account_id: string | null; credit_evidence_type: string | null;
  credit_reference: string; note: string; revision: number;
};
type Account = { account_id: string; account: string; type: string };
type Audit = { audit_id: string; operation: string; reason: string; actor: string; recorded_at: string };
type Reversal = { reversal_id: string; prize_id: string; amount: string; reversal_date: string;
  evidence_type: string; evidence_reference: string; reason: string; actor: string; recorded_at: string };
type Draft = { bookmaker: string; game_round: string; score: string; prize_type: PrizeType;
  amount: string; award_date: string; credit_status: "pending" | "unverified"; note: string };
const blank = (): Draft => ({ bookmaker: "", game_round: "", score: "", prize_type: "withdrawable_cash",
  amount: "", award_date: "", credit_status: "pending", note: "" });
const correctionFrom = (prize: Prize): Draft => ({ bookmaker: prize.bookmaker,
  game_round: prize.game_round, score: prize.score, prize_type: prize.prize_type,
  amount: prize.amount ?? "", award_date: prize.award_date,
  credit_status: prize.credit_status === "unverified" ? "unverified" : "pending", note: prize.note });
const statusLabel: Record<Status, string> = { pending: "Pending", unverified: "Credit unverified",
  credited: "Credited", retracted: "Retracted" };
const typeLabel: Record<PrizeType, string> = { withdrawable_cash: "Withdrawable cash",
  free_bet_token: "Free-bet token", restricted_bonus: "Restricted bonus", unknown: "Unknown" };

async function readResponse<T>(response: Response): Promise<T> {
  if (response.ok) return await response.json() as T;
  const body = await response.json().catch(() => ({})) as { detail?: string | { msg?: string }[] };
  const detail = typeof body.detail === "string" ? body.detail
    : Array.isArray(body.detail) ? body.detail.map(item => item.msg).join("; ") : "Request failed";
  throw new Error(detail);
}

export function FtpPrizeWorkspace({ initialRecordId, profileId, profileName }: {
  initialRecordId?: string; profileId: string; profileName: string;
}) {
  const base = `${apiBaseUrl}/profiles/${encodeURIComponent(profileId)}/ftp-prizes`;
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedId, setSelectedId] = useState(initialRecordId ?? "");
  const [draft, setDraft] = useState<Draft>(blank);
  const [creditAccount, setCreditAccount] = useState("");
  const [creditDate, setCreditDate] = useState("");
  const [evidenceType, setEvidenceType] = useState<"external_transaction" | "statement">("external_transaction");
  const [reference, setReference] = useState("");
  const [checked, setChecked] = useState(false);
  const [history, setHistory] = useState<Audit[]>([]);
  const [reversals, setReversals] = useState<Reversal[]>([]);
  const [creditedCorrection, setCreditedCorrection] = useState<{key: string; amount: string; creditDate: string; prizeType: PrizeType} | null>(null);
  const [clawbackDate, setClawbackDate] = useState("");
  const [clawbackReference, setClawbackReference] = useState("");
  const [clawbackReason, setClawbackReason] = useState("");
  const [clawbackEvidenceType, setClawbackEvidenceType] = useState<"statement" | "external_transaction">("statement");
  const [clawbackChecked, setClawbackChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [correctionState, setCorrectionState] = useState<{ key: string; draft: Draft } | null>(null);
  const retryOperation = useRef<{ key: string; id: string } | null>(null);
  const selected = prizes.find(prize => prize.prize_id === selectedId);
  const correctionKey = selected ? `${selected.prize_id}:${selected.revision}` : "";
  const creditedDraft = creditedCorrection?.key === correctionKey ? creditedCorrection : {
    key: correctionKey, amount: selected?.amount ?? "", creditDate: selected?.credit_date ?? "",
    prizeType: selected?.prize_type ?? "withdrawable_cash" as PrizeType,
  };
  const updateCreditedDraft = (changes: Partial<typeof creditedDraft>) =>
    setCreditedCorrection({ ...creditedDraft, ...changes });
  const selectedReversal = reversals.find(item => item.prize_id === selectedId);
  const correctionDraft = correctionState?.key === correctionKey ? correctionState.draft
    : selected ? correctionFrom(selected) : blank();
  const setCorrectionDraft = (next: Draft) => setCorrectionState({ key: correctionKey, draft: next });
  const matchingAccounts = accounts.filter(account => account.type.toLowerCase() === "bookie" &&
    account.account.trim().toLowerCase() === selected?.bookmaker.trim().toLowerCase());

  const load = useCallback(async () => {
    const [prizeResponse, accountResponse] = await Promise.all([
      fetch(base, { cache: "no-store", credentials: "include" }),
      fetch(`${apiBaseUrl}/profiles/${encodeURIComponent(profileId)}/accounts`, { cache: "no-store", credentials: "include" }),
    ]);
    setPrizes(await readResponse<Prize[]>(prizeResponse));
    setAccounts(await readResponse<Account[]>(accountResponse));
  }, [base, profileId]);

  useEffect(() => { void Promise.resolve().then(load).catch(cause => setError(String(cause))); }, [load]);
  useEffect(() => {
    if (!selectedId) return;
    void Promise.all([
      fetch(`${base}/${encodeURIComponent(selectedId)}/history`, { cache: "no-store", credentials: "include" }).then(readResponse<Audit[]>),
      fetch(`${base}/${encodeURIComponent(selectedId)}/reversals`, { cache: "no-store", credentials: "include" }).then(readResponse<Reversal[]>),
    ]).then(([audit, clawbacks]) => { setHistory(audit); setReversals(clawbacks); })
      .catch(cause => setError(String(cause)));
  }, [base, selectedId, prizes]);

  async function mutate(path: string, payload: object, success: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const key = JSON.stringify([path, payload]);
      if (retryOperation.current?.key !== key) retryOperation.current = { key, id: crypto.randomUUID() };
      const result = await readResponse<Prize>(await fetch(base + path, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, operation_id: retryOperation.current.id }),
      }));
      retryOperation.current = null;
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/tracker-summary-sources`);
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/ftp-prizes`);
      setPrizes(previous => previous.some(item => item.prize_id === result.prize_id)
        ? previous.map(item => item.prize_id === result.prize_id ? result : item)
        : [result, ...previous]);
      setSelectedId(result.prize_id);
      setMessage(success);
      void load().catch(cause => setError(`Saved, but the list could not refresh: ${String(cause)}`));
      return result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save prize.");
      return null;
    } finally { setBusy(false); }
  }

  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await mutate("", { ...draft, amount: draft.amount.trim() || null,
    }, "Prize evidence saved. Credit is still unverified.");
    if (saved) setDraft(blank());
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    await mutate(`/${encodeURIComponent(selected.prize_id)}/confirm-credit`, {
      expected_revision: selected.revision,
      account_id: creditAccount, credit_date: creditDate, credit_evidence_type: evidenceType,
      credit_reference: reference, note: selected.note, checked_external_evidence: checked,
    }, "External credit recorded. Promotional wins now uses the actual credit date.");
  }

  async function correct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const retract = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "retract";
    await mutate(`/${encodeURIComponent(selected.prize_id)}/correct`, {
      expected_revision: selected.revision, reason: correctionReason,
      ...correctionDraft, amount: correctionDraft.amount.trim() || null,
      credit_status: retract ? "retracted" : correctionDraft.credit_status,
    }, retract ? "Prize evidence retracted with its audit trail retained." : "Prize evidence corrected; previous version remains in audit history.");
  }

  async function correctCredited(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const saved = await mutate(`/${encodeURIComponent(selected.prize_id)}/correct-credited`, {
      expected_revision: selected.revision, reason: correctionReason,
      amount: creditedDraft.amount, credit_date: creditedDraft.creditDate,
      prize_type: creditedDraft.prizeType,
    }, "Original credited evidence corrected; its prior values remain in audit history.");
    if (saved) setCorrectionReason("");
  }

  async function reverse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !selected.account_id || !selected.amount) return;
    const path = `/${encodeURIComponent(selected.prize_id)}/reverse-credit`;
    const payload = { expected_revision: selected.revision, amount: selected.amount,
      reversal_date: clawbackDate, account_id: selected.account_id,
      evidence_type: clawbackEvidenceType, evidence_reference: clawbackReference,
      reason: clawbackReason, checked_external_evidence: clawbackChecked };
    setBusy(true); setError(""); setMessage("");
    try {
      const key = JSON.stringify([path, payload]);
      if (retryOperation.current?.key !== key) retryOperation.current = { key, id: crypto.randomUUID() };
      const result = await readResponse<Reversal>(await fetch(base + path, {
        method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, operation_id: retryOperation.current.id }),
      }));
      retryOperation.current = null;
      setReversals([result]);
      setMessage("Verified clawback recorded in its reversal period. Original credit remains in history.");
      invalidateCachedJson(`${apiBaseUrl}/profiles/${profileId}/tracker-summary-sources`);
      void load().catch(cause => setError(`Saved, but the list could not refresh: ${String(cause)}`));
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not record clawback."); }
    finally { setBusy(false); }
  }

  return <>
    <DesignPageHead><div><span className="eyebrow">{profileName} · Offer activity</span><h1>Free-to-play prizes</h1>
      <p>Record no-stake awards. Only verified withdrawable cash enters Promotional wins on its actual credit date.</p></div></DesignPageHead>
    <p><Link href={`/profiles/${encodeURIComponent(profileId)}/tracker/reports`}>View Profile report</Link>
      {" · "}<Link href={`/opportunities?scope=${encodeURIComponent(profileId)}`}>Back to opportunities</Link></p>
    {error ? <p role="alert">{error}</p> : null}{message ? <p role="status">{message}</p> : null}
    <div className="workbench-entry-grid">
      <section className="content-panel stack" aria-labelledby="ftp-record-heading">
        <h2 id="ftp-record-heading">Record FTP prize</h2>
        <form className="stack" onSubmit={record}>
          <div className="field-grid">
            <label>Bookmaker<input required value={draft.bookmaker} onChange={event => setDraft({ ...draft, bookmaker: event.target.value })} /></label>
            <label>Game or round<input required value={draft.game_round} onChange={event => setDraft({ ...draft, game_round: event.target.value })} /></label>
            <label>Score · optional<input value={draft.score} onChange={event => setDraft({ ...draft, score: event.target.value })} /></label>
            <label>Award date<input required type="date" value={draft.award_date} onChange={event => setDraft({ ...draft, award_date: event.target.value })} /></label>
            <label>Prize type<select value={draft.prize_type} onChange={event => setDraft({ ...draft, prize_type: event.target.value as PrizeType })}>
              {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Amount · if known<input inputMode="decimal" value={draft.amount} onChange={event => setDraft({ ...draft, amount: event.target.value })} /></label>
            <label>Credit status<select value={draft.credit_status} onChange={event => setDraft({ ...draft, credit_status: event.target.value as Draft["credit_status"] })}>
              <option value="pending">Pending</option><option value="unverified">Credit unverified</option></select></label>
            <label>Source note · optional<textarea rows={2} value={draft.note} onChange={event => setDraft({ ...draft, note: event.target.value })} /></label>
          </div>
          <p className="field-hint">A win notice records an award, not an actual Account credit. No bet, token or Account movement is created here.</p>
          <button className="button button-primary" disabled={busy} type="submit">Save prize</button>
        </form>
      </section>
      <aside className="content-panel stack" aria-labelledby="ftp-list-heading">
        <h2 id="ftp-list-heading">Recorded prizes</h2>
        {!prizes.length ? <p>No prize evidence recorded for this Profile.</p> : null}
        <ul>{prizes.map(prize => <li key={prize.prize_id}><button aria-pressed={prize.prize_id === selectedId}
          className="button-link" onClick={() => setSelectedId(prize.prize_id)} type="button">
          {prize.game_round} · {prize.bookmaker} · {statusLabel[prize.credit_status]}</button></li>)}</ul>
      </aside>
    </div>
    {selected ? <section className="content-panel stack" data-pd-id="ftp-prizes.details">
      <h2>{selected.game_round}</h2>
      <p>{profileName} · {selected.bookmaker} · {typeLabel[selected.prize_type]} · {statusLabel[selected.credit_status]}</p>
      <dl className="dashboard-focus-list"><div><dt>Award date</dt><dd>{selected.award_date}</dd></div>
        {selected.score ? <div><dt>Score</dt><dd>{selected.score}</dd></div> : null}
        <div><dt>Recorded amount</dt><dd>{selected.amount ? <FinancialValue animate={false} value={selected.amount} /> : "Unavailable"}</dd></div>
        <div><dt>Actual credit date</dt><dd>{selected.credit_date || "Not recorded"}</dd></div>
        {selectedReversal ? <div><dt>Verified clawback</dt><dd><FinancialValue animate={false} value={`-${selectedReversal.amount}`} /> · {selectedReversal.reversal_date}</dd></div> : null}
        <div><dt>Account reconciliation</dt><dd>Separate Account balance review</dd></div></dl>
      {selected.prize_type === "withdrawable_cash" && selected.credit_status !== "credited" && selected.credit_status !== "retracted" ?
        <form className="stack" onSubmit={confirm}><h3>Confirm actual bookmaker cash credit</h3>
          <p>Check an external transaction or statement first. A win notice or current balance alone is not proof.</p>
          <label>Linked bookmaker Account<select required value={creditAccount} onChange={event => setCreditAccount(event.target.value)}>
            <option value="">Select Account</option>{matchingAccounts.map(account => <option key={account.account_id} value={account.account_id}>{account.account}</option>)}</select></label>
          {!matchingAccounts.length ? <p role="status">No matching bookmaker Account is available in this Profile.</p> : null}
          <label>Actual credit date<input required type="date" value={creditDate} onChange={event => setCreditDate(event.target.value)} /></label>
          <label>Evidence checked<select value={evidenceType} onChange={event => setEvidenceType(event.target.value as typeof evidenceType)}>
            <option value="external_transaction">External transaction</option><option value="statement">Statement</option></select></label>
          <label>Reference · optional<input value={reference} onChange={event => setReference(event.target.value)} /></label>
          <label><input checked={checked} onChange={event => setChecked(event.target.checked)} required type="checkbox" /> I checked the actual external credit</label>
          <button className="button button-primary" disabled={busy || !matchingAccounts.length} type="submit">Confirm actual credit</button>
        </form> : null}
      {selected.credit_status === "credited" ? <p role="status">Promotional win recognised once on {selected.credit_date}. Excluded from the fee base; Account balance unchanged.</p> : null}
      {selected.credit_status !== "credited" && selected.credit_status !== "retracted" ? <details><summary>Correct or retract evidence</summary>
        <form className="stack" onSubmit={event => void correct(event)}>
          <div className="field-grid">
            <label>Bookmaker<input required value={correctionDraft.bookmaker} onChange={event => setCorrectionDraft({ ...correctionDraft, bookmaker: event.target.value })} /></label>
            <label>Game or round<input required value={correctionDraft.game_round} onChange={event => setCorrectionDraft({ ...correctionDraft, game_round: event.target.value })} /></label>
            <label>Score · optional<input value={correctionDraft.score} onChange={event => setCorrectionDraft({ ...correctionDraft, score: event.target.value })} /></label>
            <label>Award date<input required type="date" value={correctionDraft.award_date} onChange={event => setCorrectionDraft({ ...correctionDraft, award_date: event.target.value })} /></label>
            <label>Prize type<select value={correctionDraft.prize_type} onChange={event => setCorrectionDraft({ ...correctionDraft, prize_type: event.target.value as PrizeType })}>
              {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>Amount · if known<input inputMode="decimal" value={correctionDraft.amount} onChange={event => setCorrectionDraft({ ...correctionDraft, amount: event.target.value })} /></label>
            <label>Credit status<select value={correctionDraft.credit_status} onChange={event => setCorrectionDraft({ ...correctionDraft, credit_status: event.target.value as Draft["credit_status"] })}>
              <option value="pending">Pending</option><option value="unverified">Credit unverified</option></select></label>
            <label>Source note · optional<textarea rows={2} value={correctionDraft.note} onChange={event => setCorrectionDraft({ ...correctionDraft, note: event.target.value })} /></label>
          </div>
          <label>Reason for correction<input required minLength={3} value={correctionReason} onChange={event => setCorrectionReason(event.target.value)} /></label>
          <div className="button-row"><button className="button button-primary" disabled={busy} type="submit" value="correct">Save correction</button>
            <button className="button button-secondary" disabled={busy} type="submit" value="retract">Retract with reason</button></div>
        </form></details> : null}
      {selected.credit_status === "credited" && !selectedReversal ? <details><summary>Correct original credited evidence</summary>
        <form className="stack" onSubmit={correctCredited}>
          <p>Use this only when the original amount, credit date or classification was entered incorrectly. Current reports will restate the original period.</p>
          <label>Prize type<select value={creditedDraft.prizeType} onChange={event => updateCreditedDraft({ prizeType: event.target.value as PrizeType })}>
            {Object.entries(typeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Corrected amount<input required inputMode="decimal" value={creditedDraft.amount} onChange={event => updateCreditedDraft({ amount: event.target.value })} /></label>
          <label>Corrected actual credit date<input required type="date" value={creditedDraft.creditDate} onChange={event => updateCreditedDraft({ creditDate: event.target.value })} /></label>
          <label>Reason for correction<input required minLength={3} value={correctionReason} onChange={event => setCorrectionReason(event.target.value)} /></label>
          <button className="button button-primary" disabled={busy} type="submit">Save factual correction</button>
        </form></details> : null}
      {selected.credit_status === "credited" && !selectedReversal ? <details><summary>Record actual later clawback</summary>
        <form className="stack" onSubmit={reverse}>
          <p>Only use this after checking an actual external reversal. A revocation notice alone is not evidence of money taken back.</p>
          <p>Full credited amount: <FinancialValue animate={false} value={selected.amount ?? "0"} /> · Account remains unchanged here.</p>
          <label>Verified reversal date<input required type="date" value={clawbackDate} onChange={event => setClawbackDate(event.target.value)} /></label>
          <label>Evidence checked<select value={clawbackEvidenceType} onChange={event => setClawbackEvidenceType(event.target.value as typeof clawbackEvidenceType)}>
            <option value="statement">Statement</option><option value="external_transaction">External transaction</option></select></label>
          <label>External reference<input required value={clawbackReference} onChange={event => setClawbackReference(event.target.value)} /></label>
          <label>Reason<input required minLength={3} value={clawbackReason} onChange={event => setClawbackReason(event.target.value)} /></label>
          <label><input required type="checkbox" checked={clawbackChecked} onChange={event => setClawbackChecked(event.target.checked)} /> I checked the actual external clawback</label>
          <button className="button button-secondary" disabled={busy} type="submit">Record verified clawback</button>
        </form></details> : null}
      <details><summary>History and audit</summary><ul>{history.map(item => <li key={item.audit_id}>
        {item.operation} · {new Date(item.recorded_at).toLocaleString("en-GB")} · {item.actor}{item.reason ? ` · ${item.reason}` : ""}
      </li>)}{selectedReversal ? <li key={selectedReversal.reversal_id}>Verified clawback · {new Date(selectedReversal.recorded_at).toLocaleString("en-GB")} · {selectedReversal.actor} · {selectedReversal.reason}</li> : null}</ul></details>
    </section> : null}
  </>;
}
