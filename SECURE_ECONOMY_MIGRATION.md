# Secure economy: staged foundation only

**Not production-ready. Do not enable or deploy this as a live wallet migration.**
This branch adds a backend Ludo prototype and tests. It does not change the live UI,
legacy wallet, Firebase rules, balances or other games. The existing wallet is still
client-writable; the new backend alone does not secure it.

## Prototype contract

- Modes: 1v1 and 2v2; entries ₹0/10/20/50/100. Amounts in the API are rupees;
  all stored money is integer paise. No commission; full pot split equally
  between winning team members. Payout is marked withdrawable winnings.
- Backend callable `secureLudo` requires Firebase password authentication and
  App Check. Disabled unless the server environment explicitly sets
  `ENABLE_SECURE_ECONOMY=true`.
- `create`: mode, stake, requestId (stable unique 16–80 character ID on retries).
- `quote`: code; returns mode, stake and capacity without charging. Show the
  entry to the player and obtain confirmation before `join`.
- `join`: code, mode, stake (must match room terms). `close`: code (host only,
  waiting only). `roll`, `move`, `timeout`: code, revision; move also needs
  tokenId. The server generates dice and validates moves. A scheduled sweep
  expires waiting rooms and advances timed-out turns. Repeated missed turns
  forfeit the match. UI must read room state and wallet through authenticated
  listeners, not calculate balances locally.
- Rules fragment is for review only, not a complete rules file. Do not replace
  existing rules with it. `haloEconomy/wallets/{uid}` contains total and
  withdrawable paise; rooms are readable by members only. There is no client
  write grant for this subtree. The backend needs preprovisioned wallets.

## Required before production

1. Replace the single global RTDB transaction with a scalable, audited atomic
   ledger/escrow design. This prototype reads and rewrites the entire economy
   and will contend under load. Bound expiry queries, add rate limits and
   retention, and audit permissions, game rules and financial invariants.
2. Migrate all other game settlements, main-wallet reads, welcome/referral
   bonuses, deposits and withdrawals to trusted server operations with
   idempotency and reconciliation. Never trust client-reported wins or balances.
   Keep bonus and withdrawable funds separate.
3. Freeze legacy financial writes during a controlled cutover. Reconcile balances
   against trusted payment and payout records; do not blindly import potentially
   client-modified balances. Preserve unrelated legacy data. Lock legacy write
   grants at their parent paths as well as child fields: child denies cannot
   override parent grants in RTDB.
4. Integrate UI, configure App Check, test in Firebase emulators and staging
   (including simultaneous joins, retries, disconnects and payout reconciliation),
   audit rules and load-test. Configure deployment and billing only after review.
5. Back up, arrange rollback and get explicit approval for the live cutover.
   No production funds or rules are changed by this branch.

Run the pure domain tests with `node --test functions/*.test.cjs`.
