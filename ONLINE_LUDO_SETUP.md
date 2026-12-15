# Online Ludo — RTDB only

Private free 1v1 and 2v2 rooms use Firebase Authentication and RTDB transactions
and listeners. No Cloud Functions or Blaze plan is required. Players sign in
with distinct Halo accounts. Create a room, share its six-digit code, and the
match starts automatically when full. Yellow + Red play Blue + Green in 2v2.

## Publish rules once

The frontend deployment does not publish Firebase database rules. An authorized
Firebase administrator must publish the updated `database.rules.json` in
Firebase Console → Realtime Database → Rules. This file includes the existing
Halo player/referral rules as well as the new haloLudoRooms rules. Compare it
with your live rules first and preserve any production-only changes. Do not
turn on public read/write. No Firebase CLI is necessary if using the console.

## Limitations

Room codes are not strong secrets: signed-in Halo players can read a room if
they know or guess its code. Dice use browser crypto but the client is not
trusted; rules validate turns, ranges and some moves, not full anti-cheat or
randomness. These rooms are free play only: no wallet deductions, prizes or
withdrawals. Use a trusted server for any real-money game. Waiting rooms expire
for new joins after 30 minutes; the host can close them. No automatic room
cleanup is configured.

Test with two or four separate signed-in accounts after publishing the rules.
