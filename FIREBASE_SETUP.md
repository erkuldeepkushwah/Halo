# Halo player accounts

Use the Firebase Auth project arena-5eae8. The mobile form maps an Indian mobile number to a stable email alias and uses Email/Password. This provides password login without SMS verification. The alias has no inbox. Password recovery must be handled by support after ownership checks. Existing browser-only accounts must register once. Their old browser password and shared local wallet are never imported.

Enable Anonymous for the Guest button. Bind Mobile links an email credential to the guest UID before logout. Signing out of an unlinked guest loses access. Normal sessions persist in the same browser until logout or browser data removal.

## Shared Realtime Database

The repo's database.rules.json is the isolated Halo policy used in the emulator. **Do not replace the entire shared database rules with this file.** Other apps use the same instance.

1. Remove public root read and write grants. Move the other apps' access rules to their respective branches. Review their required access separately, especially private accounts and recharge requests.
2. Merge the `rules.haloPlayers` object from database.rules.json alongside the other apps' rules. Do not grant broader access at an ancestor. Publish the merged rules after reviewing legacy app access.
3. Verify the preview against those rules. A signed-out request to /haloPlayers/halo-access-check.json should return permission denied. The app blocks access when that request succeeds.
4. Verify mobile registration, guest linking, refresh, profile editing, and sign-in after logout before releasing to production.

Halo reads and writes only `haloPlayers/{uid}`. The balance is `playerState/balance`. The name and cropped picture are `profile/playerName` and `profile/avatarUrl`. Presets use local asset paths. Uploaded photos are small data URLs in RTDB. There is no Firebase Storage dependency. The welcome transaction and claim marker are created atomically once per Firebase UID. No old tournament balances are imported.

This is a demo wallet. Rules restrict access by UID and validate initial credits, but the browser reports game outcomes and can change its own balance. Real payouts require trusted server-side game settlement.
