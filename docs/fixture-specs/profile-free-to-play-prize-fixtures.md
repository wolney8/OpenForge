# #72 proposed free-to-play prize fixtures

Status: proposal only. No financial formula or storage change has been approved. All identities are fictional.

| Fixture | Evidence | Proposed assertion after reporting decision |
| --- | --- | --- |
| `FTP-CASH-001` | `PROFILE-FTP-001`, Bookmaker A football quiz, round 1, 6/6, no stake, £45 withdrawable cash, award known and credit confirmed later | One £45 promotional-win source for the winning Profile on the credit date; Account balance is separately observed; no Cash Adjustment Deposit/TopUp/Correction or Sportsbook row. |
| `FTP-PENDING-001` | Same game family, £45 described as pending, no credit date | No realised cash/P&L; credit remains unverified. |
| `FTP-TOKEN-001` | £45 free-bet token awarded by a no-stake quiz | Face value is non-cash and not realised profit; no synthetic qualifying Sportsbook bet. Independent award linkage remains a decision. |
| `FTP-BONUS-001` | £45 restricted bonus, terms and credit unknown | No withdrawable cash or realised profit; restrictions remain explicitly unknown. |
| `FTP-WITHDRAW-001` | A later £45 withdrawal from the credited Account | Withdrawal is one cash movement; promotional win remains one income source and is never recognised again. |
| `FTP-ISOLATION-001` | Another Profile and viewer | Cannot read or mutate `PROFILE-FTP-001` prize; combined totals include it only for an authorised Profile. |
| `FTP-RETRY-001` | Matching and conflicting operation retries | Matching retry returns the original prize; conflicting retry fails without another amount or audit event. |

Exact P&L, fee-base and reconciliation expected values must be filled from the owner's decisions and approved calculation contract before implementation tests assert them.
