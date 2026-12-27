# Admin invitations and password recovery

Only the backend talks to Brevo. It sends the HTML and plain text versions directly through the [transactional email API](https://developers.brevo.com/reference/send-transac-email). The same build and templates work with a personal or team account. No SMTP credentials, frontend mail settings, Brevo templates or marketing lists are needed.

## Check the connection without a database

Run the commands below from `backend` after `npm ci`. Edit the existing entries in the ignored `backend/.env` locally. On a new checkout, start with `.env.example`. Use your deployment secret manager for hosted environments. Never put API keys in `VITE_*`, tracked files, logs or screenshots.

1. Start with `MAIL_MODE=mock` and run `npm run mail:check`. This exercises the local configuration without network access. The diagnostic never connects to MongoDB or creates a password.
2. In your own Brevo account, [create and verify a sender](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email) under Settings → Senders, Domains, IPs → Senders. Use an inbox you control. Confirm that transactional sending is active.
3. Under Settings → SMTP & API → API Keys & MCP, [generate an API key](https://help.brevo.com/hc/en-us/articles/40159485019794-Create-and-manage-your-API-keys). Use [restricted permissions](https://help.brevo.com/hc/en-us/articles/40158277171474-About-API-key-permissions) with Transactional email set to All and unrelated permissions set to None. Store the key directly in `BREVO_API_KEY`.
4. Configure the values below. Keep the existing `OTP_SECRET` if already provisioned. Otherwise generate 32 random bytes with a password manager, store them as hex and use a different value from `JWT_SECRET`. Share the same secret across backend instances within one environment.
5. Run `npm run mail:sandbox` in sandbox or live mode. This command sends a [Brevo sandbox](https://developers.brevo.com/docs/using-sandbox-mode) request with a placeholder recipient. It validates the API request without delivery or a transactional log. It does not change how the running portal sends mail. Portal requests in sandbox still transmit their content to Brevo, so use synthetic accounts.
6. To receive a real test message, set `MAIL_MODE=live` and allow exactly one inbox you control. Run `npm run mail:check -- --send` and check that inbox, spam folder and Brevo transactional logs. The diagnostic refuses a wildcard or multiple addresses. Acceptance by Brevo does not guarantee delivery.

| Backend setting | Personal test | Team rollout |
| --- | --- | --- |
| `MAIL_MODE` | `sandbox`, then `live` | `live` |
| `BREVO_API_KEY` | Personal API key | Organization API key |
| `MAIL_FROM_NAME` | Student Excellence Team | Student Excellence Team |
| `MAIL_FROM_EMAIL` | Verified personal sender | Verified team sender |
| `MAIL_REPLY_TO` | Inbox you monitor | Team inbox |
| `MAIL_ALLOWED_RECIPIENTS` | One test admin email | Start with one test inbox, then a comma-separated list or explicitly `*` for all admins |
| `ADMIN_PORTAL_URL` | `http://localhost:5173` | Actual HTTPS portal origin without a path |
| `OTP_SECRET` | Stable local secret | Independent deployment secret |

Restart the backend after editing settings. The diagnostic reads configuration on each run. Environment variables supplied by the host take priority over the file. The live allowlist blocks other recipients, it never redirects their credentials. Do not use a personal account with a shared or production database.

If Brevo blocks the server IP, verify the outbound address with the network owner and review [Authorized IPs](https://help.brevo.com/hc/en-us/articles/5740111683858-Authorize-and-block-IP-addresses-for-API-and-SMTP-security) under Settings → Security. Keep IP protection enabled. Recheck with `npm run mail:sandbox` before resending a failed invitation. For deployment, use a stable outbound IP.

### Shared test environment

Use a team-approved Brevo account and a restricted recipient list. Verify `MONGODB_URI` and `MONGODB_DB_NAME` together. The explicit database name takes precedence over the URI path. Sign in with the existing test admin credentials. The seed password does not change an existing account. Do not run the seed script on a shared database.

When a recipient is excluded, invitation creation and resend fail before a new credential is queued. Signed-in change requests explain the restriction. Public recovery always gives the same acknowledgement for a valid email to avoid revealing account eligibility.

## Exercise the portal locally

1. Use an isolated MongoDB database. For example, set `MONGODB_URI=mongodb://127.0.0.1:27017` and `MONGODB_DB_NAME=ace-mail-test` with a local MongoDB server. Set a local `JWT_SECRET` and configure a separate root `ADMIN_EMAIL`, `ADMIN_NAME` and `ADMIN_PASSWORD`. Run `npm run seed:admin` once on the empty test database. Remove the seed password from the environment afterwards.
2. Start `npm run dev` in `backend` and `frontend` in separate terminals. Keep the backend running for mail processing. Use restricted live mode for the inbox steps. Neither simulation mode prints or delivers credentials.
3. As the root admin, open Admins and invite the exact allowlisted address. Use an address distinct from the root. Check pending status. In a private browser window, sign in with the temporary password and set a different password. Confirm dashboard access requires signing in again. If already invited in mock or sandbox, use Resend invite after the cooldown.
4. Use Change password while signed in. Confirm the current password, enter the emailed code and set a new password. Old sessions should lose API access. Check for the security notification.
5. Sign out and use Forgot password for the active test account. Complete the code challenge and verify only the new password works. Try an incorrect code, a previously used code and a resend. Unknown and blocked accounts should receive the same public acknowledgement without an email.
6. Run `npm test` in each project. In `frontend`, also run `npm run lint` and `npm run build`. The backend tests use isolated data and simulated delivery.

## Roll out to the team

Verify the team sender in the organization's Brevo account first. A Gmail address belongs to `gmail.com`. To use `ace.brototype.com` for authenticated sending, [authenticate that domain](https://help.brevo.com/hc/en-us/articles/12163873383186-Authenticate-your-domain-with-Brevo-Brevo-code-DKIM-DMARC) with the DNS records Brevo supplies and use a sender address ending in `@ace.brototype.com`. Reply-to can remain Gmail. `ADMIN_PORTAL_URL` determines the login link only.

- Configure the team column above and restart every instance. Production requires live mode and an HTTPS portal origin. Confirm the root has a working mailbox. Keep the JWT and OTP secrets stable when switching providers or senders in the same environment. Rotating the OTP secret invalidates outstanding codes, grants and temporary passwords.
- Set independent random JWT and OTP secrets of at least 32 characters. Production requires at least 10 bcrypt rounds. Before deploying, check existing secrets and plan rotation carefully. Changing the JWT secret ends existing sessions.
- Sign-in allows 15 submissions per normalized email and 150 per client IP per 15-minute window. For a reverse proxy, set `TRUSTED_PROXY_IPS` only to the exact proxy addresses that sanitize forwarded client headers. Leave it blank for direct connections.
- Test with one approved inbox before expanding the allowlist. Review access to transactional logs and [disable email previews or limit retention](https://help.brevo.com/hc/en-us/articles/4415743225746-Configure-a-custom-retention-period-for-your-transactional-logs-and-email-previews) to protect credentials. Check the proxy configuration so IP throttling uses the actual trusted client address.
- Deploy the API and UI together. Existing active admins require no password migration. Old clients that submit passwords during admin creation or editing must be upgraded. Keep at least one Node server running to process pending jobs. Stop older instances before changing modes and request fresh credentials after switching.
- If delivery fails, check key permissions, sender verification, transactional activation, credits, allowlist and delivery logs. Rate-limit responses use bounded retries. After an ambiguous timeout or server error, check for delivery before requesting a fresh code or invitation. The app does not track final delivery via webhook.
- Defaults are a 24-hour temporary password, six-digit codes valid for 10 minutes, five guesses, a 60-second resend cooldown and a five-minute single-use grant. Configuration ranges are enforced in [mail settings](../backend/src/config/mail.js).
