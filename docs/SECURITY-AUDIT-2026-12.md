# IVRA security audit and hardening, December 2026

Rollback point: git tag `pre-security-hardening-2026-12-20`.

## Actual stack (checked, not assumed)
- React 19 + Vite 7 SPA on Firebase Hosting (ivra.web.app). No server pages, no cookies.
- Firebase Auth (email/password + Google). Firebase hashes passwords (scrypt) and throttles logins.
- Firestore (multi-tenant `restaurants/{rid}/...`), rules check custom claims (rid, role).
- Cloud Functions v2 callables (europe-west1, max 2 instances). Every write goes through a function.
- No SQL database, so SQL injection does not apply. Secrets: Firestore `servioMeta/keys` (closed to clients) + Secret Manager.

## Findings
| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Medium | PayPal: the plan granted came from the request/pending record, not from the PayPal plan actually paid. A manager could pay for the cheap plan and end up on a higher one. | Fixed: the tier and extra branches now come from the PayPal `plan_id`. Unknown plan = not activated + security log. |
| 2 | Medium | No general rate limiting on the API. | Fixed: 240 calls/min per account, 40/min per IP when signed out, stricter limits on public endpoints (demo login 10 per 10 min, certificate 30/min, candidate test 60/min, error log 20/min). |
| 3 | Medium | No clickjacking protection, no HSTS. | Fixed: `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'`, HSTS 1 year, COOP. |
| 4 | Low | CORS open to any site. | Fixed: only IVRA's own domains + localhost. |
| 5 | Low | Uploads trusted the type the browser declared. | Fixed: real type read from the file bytes (JPG/PNG/WEBP/PDF only). |
| 6 | Low | Platform-owner critical actions (API keys, delete restaurant, grant plan) worked on an old session. | Fixed: need a sign-in within the last 60 min. |
| 7 | Low | PayPal approve link not checked. | Fixed: must be https on paypal.com / sandbox.paypal.com. |
| 8 | Low | Denied/blocked requests were not logged as security events. | Fixed: `securityEvent` JSON logs (no emails, passwords or file contents; ids hashed). |
| 9 | Info | Dependencies: `websocket-driver` (high) | Fixed (patch update). |
| 10 | Info | `@grpc/grpc-js` via the firebase web SDK (high) | Remains: it is the Node-only part of the SDK, not in the browser bundle. Fix needs a breaking upgrade. |
| 11 | Info | functions: 8 moderate (firebase-admin chain, uuid) | Remains: needs the major firebase-admin 14 upgrade; plan it as its own tested change. |
| 12 | Low | App Check not enforced | Remains: needs manual setup (below). |

Already good before this work: least-privilege Firestore/Storage rules with a final deny, server-side role checks on every function, email verification for creating restaurants and for the owner console, join-code brute-force lock, session revoke on unlink, audit logs, soft delete, no `eval`/`dangerouslySetInnerHTML`, no secrets in the frontend (only the public Firebase config).

## Tests actually run
- Typecheck (app + functions): pass.
- Unit tests: 38 files / 253 tests pass, including 10 new security tests (rate limiter, file bytes check, recent login, CORS list).
- Firestore rules tests (emulator): 18/18 pass.
- Integration tests (functions emulator): 22/22 pass.
- Production build: pass.
- Emulator probes: hosting returns all new headers; demo login blocked on the 11th call; public endpoint blocked after 30 calls/min; denied calls logged.
- Secret scan of src, functions and dist: only placeholders and the public Firebase web key.
- Not verifiable locally: CORS (the functions emulator always allows every origin) and the real client IP header.
- Live, after deploy on 2026-12-20: all new headers served (HSTS, X-Frame-Options DENY, CSP frame-ancestors, COOP, report-only CSP). CORS preflight from ivra.web.app is allowed; from another site it gets no allow-origin header, so the browser blocks it.
- Live per-IP limit could not be tested from the test machine: its outgoing address changes on every request (about 30 different IPs in 70 calls, seen in Google's request logs), so no single IP reached the limit.

## Manual steps (cannot be done from code)
1. App Check: create a reCAPTCHA Enterprise key, put it in `VITE_APPCHECK_SITE_KEY`, then set `ENFORCE_APP_CHECK=true` for functions.
2. Firebase Auth: turn on the password policy and email enumeration protection in the console. MFA needs Identity Platform (paid tier).
3. Cloud Logging: a log-based alert on `jsonPayload.securityEvent` (e.g. more than 50 per 10 min).
4. Confirm the daily Firestore backup schedule exists.
5. Optional: a PayPal webhook for instant updates (a daily sync runs today).

## Hosting limits
- Firebase Hosting forces HTTPS and manages TLS itself.
- Rate limits are counted per function instance (max 2), so the real ceiling is up to twice the numbers above.
- The full Content-Security-Policy is in report-only mode first, so Google sign-in cannot break; enforce it after checking the browser console on the live site.
- Nothing is 100% secure; this lowers the risk, it does not remove it.
