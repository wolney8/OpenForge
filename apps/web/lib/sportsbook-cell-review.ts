/** Review-only copy for Sportsbook grid actions. The native Workbench owns every write. */
export function sportsbookCellReview(column: "back_bet_status" | "status", record: Record<string, unknown>, profileName: string, recordId: string) {
  const status = String(record.status ?? "Not recorded");
  const result = String(record.result ?? "Pending");
  const event = String(record.event_name ?? "Sportsbook bet").trim() || "Sportsbook bet";
  const context = `${event} · ${profileName} · ${recordId}`;
  const protectedRecord = ["Settled", "Void", "Cancelled", "Free Bet Awarded"].includes(status);
  if (column === "back_bet_status") {
    const confirmed = record.back_placement_confirmed === true;
    const enteredStake = String(record.back_stake ?? "").trim();
    const enteredOdds = String(record.back_odds ?? "").trim();
    const entered = enteredStake && enteredOdds
      ? `Entered Back stake £${enteredStake} and odds ${enteredOdds}. These entries alone do not prove external placement.`
      : "Entered Back stake or odds are missing. They do not prove external placement.";
    return {
      title: "Back Bet review",
      context,
      reason: `${confirmed ? "Back confirmation is recorded." : "Back confirmation is not recorded."} ${entered} ${protectedRecord ? "This record requires an audited correction to change placement evidence." : "Review the actual placement evidence in the Workbench."}`,
      actionLabel: protectedRecord ? "Review protected record in Workbench" : confirmed ? "Review Back confirmation in Placement" : "Open Placement to review Back evidence",
      stage: protectedRecord ? "settlement" as const : "placement" as const,
    };
  }
  return {
    title: "Status review",
    context,
    reason: protectedRecord
      ? `${status} is protected. Recorded result: ${result}. Review Correction remains the audited change path.`
      : status === "Placed" && result === "Pending"
        ? "Status: Placed. Result: Pending. A recorded result is still needed before settlement; the event date is not a settlement deadline."
        : `Status: ${status}. Result: ${result}. Review the recorded placement and result before any lifecycle change.`,
    actionLabel: protectedRecord ? "Review protected status in Workbench" : "Review Status in Finish / Review",
    stage: "settlement" as const,
  };
}
