# Offline wallet migration preflight

This tool is read-only. It does not authenticate records, migrate balances, change rules, or connect to Firebase.

Run locally on a protected machine:
```sh
node --test tools/audit-wallet-migration.test.cjs
node tools/audit-wallet-migration.cjs legacy.json verified.json > report.json
```

`legacy.json` is a UID-keyed map of haloPlayers, or a full export containing that key. Each player needs `playerState.balance` and `playerState.withdrawableBalance` in rupees. Missing winnings classification is flagged, not guessed.

`verified.json` is a separately reconciled, operator-reviewed UID map, e.g. `{"exampleUid":{"total":5000,"withdrawable":1000}}` (integer paise). Obtain it from independently verified payment and game records, not by copying the client-writable database. A match still requires review. Exit 2 indicates unresolved rows; exit 1 indicates input error. The report contains UIDs and statuses; treat it as private.

Never commit exports, reports, service-account keys or other credentials. Keep backups and reconcile all pending withdrawals before a controlled cutover. This audit is not authorization to credit wallets or deploy.
