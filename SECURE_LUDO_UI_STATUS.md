# Secure Online Ludo UI — staging only

The new UI is disabled by default. It calls the server callable, requests a quote before joining, and displays the server wallet. It does not use the legacy client-side room transactions for the secure flow.

Do not enable in production. The backend in `functions/` is a prototype and is disabled by default. The global RTDB transaction is not suitable for production load. The legacy main wallet is not yet migrated or locked, so the new wallet is not yet the platform-wide main wallet.

Before release: replace and audit the ledger/escrow architecture; reconcile and migrate balances and pending withdrawals; migrate all financial writers and lock legacy client writes; configure authenticated RTDB reads, App Check, Functions deployment and billing; run full typecheck, build, emulator, concurrent settlement and security tests. Only then configure server ENABLE_SECURE_ECONOMY and build VITE_SECURE_LUDO_ENABLED after explicit cutover approval. No live Firebase configuration or balances are changed by this branch.
