# Halo player accounts

Use the Firebase Auth project arena-5eae8. The mobile form maps an Indian mobile number to a stable email alias and uses Email/Password. This provides password login without SMS verification. The alias has no inbox. Password recovery must be handled by support after ownership checks. Existing browser-only accounts must register once. Their old browser password and shared local wallet are never imported.

Guest mode runs entirely on the device. It uses a separate browser profile and a session marker. Guest logout clears the marker and keeps the profile for the next guest visit on that browser. Clearing browser data erases it. No anonymous Firebase account is created and guest credit cannot be imported into a mobile wallet. Mobile login persists through Firebase Auth until logout or browser data removal.

## Shared Realtime Database

The repo's database.rules.json is the isolated Halo policy used in the emulator. **Do not replace the entire shared database rules with this file.** Other apps use the same instance.

1. Remove public root read and write grants. Move the other apps' access rules to their respective branches. Review their required access separately, especially private accounts and recharge requests.
2. Merge all four Halo rule branches from database.rules.json alongside the other apps' rules. Do not grant broader access at an ancestor. Publish the merged rules after reviewing legacy app access.
3. Verify the preview against those rules. A signed-out request to /haloPlayers/halo-access-check.json should return permission denied. Firebase signup and login work independently. Online wallet and profile access pause when that request succeeds. Guest play remains available.
4. Verify mobile registration, local guest isolation, refresh, profile editing, and sign-in after logout before releasing to production.

For registered accounts Halo keeps each private profile and game wallet at `haloPlayers/{uid}`. Referral data uses the separate Halo-only branches described below. The balance is `playerState/balance`. The name and cropped picture are `profile/playerName` and `profile/avatarUrl`. Presets use local asset paths. Uploaded photos are small data URLs in RTDB. There is no Firebase Storage dependency. The welcome transaction and claim marker are created atomically once per Firebase UID. No old tournament balances are imported.

This is a demo wallet. Rules restrict access by UID and validate initial credits, but the browser reports game outcomes and can change its own balance. Real payouts require trusted server-side game settlement.

## Referral codes and bonuses

Merge the four Halo-only branches from `database.rules.json` into the current deployed rules: `haloPlayers` (including the restricted cross-account balance increment rule), `haloReferralCodes`, `haloReferralProfiles`, and `haloReferralClaims`. Keep all other existing database rules. Publish only after reviewing the merged rules. Do not add public root grants.

On account load each Firebase UID gets a permanent code of four uppercase letters and two digits. The code registry and private owner mapping are reserved together in an atomic update. The registry permits lookup of an individual code (opaque UID only; no phone, profile, or wallet data), but denies listing. At signup, the code is checked and a single immutable claim is committed along with +100 to the code owner's wallet in the same atomic multi-location update. The new account retains its separate ₹50 welcome credit. Rules require both writes together, reject a second claim for the same UID, reject self-referrals, and require the recipient's canonical code. The referrer only reads claims addressed to their own UID. Existing balances and other app branches are preserved. No cash is added when someone merely copies or shares a link.

The rules must be deployed for referrals to become available. Until then, normal account play remains available and the referral screen reports the service unavailable. Referral code validation prevents a signup with a code that cannot be resolved. As with the existing wallet, credits are demo game balance; unverified mobile aliases and browser-controlled game settlements cannot support real-money payouts. For real payouts, move all wallet mutations behind a trusted backend and verify phone ownership.

## Wallet balance split

The online wallet stores `haloPlayers/{uid}/playerState/balance` (total playable balance) and `haloPlayers/{uid}/playerState/withdrawableBalance` (current winnings eligible for a demo withdrawal). Normal funds are the difference. The welcome bonus, referral credits, promotions, free/ticket Lucky Spin rewards, gift codes, claims, cashback and offer rewards increase the total only. Paid game payouts also increase the winnings subset. Stakes and purchases spend normal funds first, then winnings. A canceled Ludo entry restores the original funding split using its unique entry record. A withdrawal decreases the total and winnings together. Account state mutations use RTDB transactions to recalculate the split against the current stored wallet on concurrent updates.

Existing records without a winnings field are initialized with zero withdrawable balance, preserving the full old playable total as normal balance. Historical transaction lists are capped and cannot reliably distinguish old promotional and game payouts. Guest wallets keep the split only on-device.

The previous deployed Halo rules already allow owner-written extra playerState fields, so saving the two balances does not require a schema migration in the console. Merge the updated `playerState` validation and new `withdrawableBalance` validation from database.rules.json into the deployed Halo rules for additional range checks; preserve other branches, including referrals and legacy apps. The rules ensure the subset stays nonnegative and does not exceed the total, but the demo's own-wallet writes and game outcomes remain client-controlled. A production withdrawal system needs trusted server-side game results, immutable ledger entries and payout authorization. No bank transfers are performed by this app.

## Tiger King ranking

The lobby opens the Tiger King ranking once on entry. Close it with the X or tap outside; reopen it from Get ₹10,000. Each event lasts 24 hours and uses a shared, immutable server-time window. The current ranking automatically changes to the next event when its timer expires. A completed result stays in the player's event selector only until its claim is submitted, then the UI returns to the current ranking.

Merge the updated `tigerKingEntries` and `tigerKingClaims` branches (legacy read-only), plus the new `tigerKingEvents`, `tigerKingPlayerEvents` and `tigerKingEventClaims` branches in `database.rules.json` with your existing deployed rules. Do not erase other apps' rules or existing legacy results.

- `tigerKingEvents/{eventId}/timer`: immutable event start and end timestamps.
- `tigerKingEvents/{eventId}/entries/{uid}`: completed Dragon VS Tiger round totals, including stake, winnings and profile fields. Entries stop accepting writes once the timer expires.
- `tigerKingPlayerEvents/{uid}/{eventId}`: player's unclaimed completed results. The marker is removed after that event's claim is stored.
- `tigerKingEventClaims/{eventId}/{uid}`: one claim per eligible signed-in account after the server-side event deadline, including rank, prize, totals, name and claim status.

The ranking sorts stored total winnings descending and uses the UID for ties. Rank 1 with positive winnings can request ₹10,000; participating players ranked 2 or lower can request ₹30. A claim is recorded as pending review, not a wallet credit. The demo client reports its game results; RTDB can enforce the event deadline and a single claim but cannot establish the true rank of client-reported results. Review the stored ranking before approving a claim. A trusted server must settle and verify results for real payouts.

## Practice opponents and online player avatars

Ludo Ninja (2 and 4 players) and Snakes & Ladders use the 200 simulated profiles in `src/data/ludoBotProfiles.json`. The supplied per-mode match totals and win/loss records are preserved, and demo balances are seeded for those profiles. Opponent match changes are saved locally, separately from signed-in players' actual wallet and match statistics. The bot profiles and assets are not used to fill human online seats.

Merge the new `haloLudoPlayerAvatars` rules and the updated `tigerKingEvents` avatar validation into the deployed rules. Real online Ludo players publish their chosen profile image to the avatar-only branch when playing; other room participants can view it. This does not change room data or expose the private wallet. Until these rules are deployed, existing online rooms continue to function with fallback avatars. Tiger King entries also store the actual selected photo with the event score.
