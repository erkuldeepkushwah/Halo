# Online Ludo rooms
Free private 1v1 and 2v2 rooms use Firebase Authentication, Realtime Database
listeners and the callable Cloud Function `ludoRoom` in us-central1. No wallet
debits, payouts or bots are involved. Two opposing teams in 2v2 are Yellow+Red
and Blue+Green. Dice are generated on the server; game updates are validated
in RTDB transactions. A turn expires after 60 seconds; connected clients ask
the function to advance expired turns. Rooms can be resumed on the same account.

## Deploy the backend before using online rooms
The Cloudflare Pages frontend does not deploy Firebase Functions or RTDB rules.
Use an authorized Firebase project administrator and review the current live
rules before replacing them. Cloud Functions requires the Blaze billing plan.
From the repository root, with Node 22 and Firebase CLI installed:

    npm --prefix functions install
    npm --prefix functions test
    firebase login
    firebase deploy --project arena-5eae8 --only database
    firebase deploy --project arena-5eae8 --only functions:ludoRoom

The database deploy replaces the project's RTDB rules with database.rules.json;
merge any production-only rules first. Do not enable public read/write.
Then deploy the frontend (Cloudflare Pages). Use two or four distinct signed-in
Halo accounts in separate browsers/devices to verify create, join, turns and
reconnection. Guest accounts cannot join. Never use these free-room flows for
cash wagers without a separate audited wallet and anti-abuse backend.
