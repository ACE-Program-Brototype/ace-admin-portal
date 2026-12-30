# ACE Community backend

## Setup

Use Node.js 22.13+ or a newer supported release, npm and MongoDB. In the backend directory run `npm ci`. Copy `.env.example` to `.env` on a new installation and fill in the necessary settings. Keep real values outside source control. Use `npm run dev` for development or `npm start` to start once. The default listener is port 5001.

- Supply **JWT_SECRET** and **ADMIN_EMAIL** before starting. Keep the same signing value and root email during deployment. The API no longer supplies either value as a fallback. JWT_EXPIRES_IN defaults to 7d. STUDENT_JWT_EXPIRES_IN defaults to 1h (used by `npm run student:token`). BCRYPT_SALT_ROUNDS defaults to 10.
- Student login cookie defaults to `studentToken` (`STUDENT_TOKEN_COOKIE`) with a 7-day max age (`COOKIE_MAX_AGE`).
- MONGODB_URI is required in production. MONGODB_DB_NAME overrides the default database of `ace` in production or `ace-test` otherwise. An unreachable database prevents startup.
- CLIENT_URL and ALLOWED_ORIGINS both accept a comma-separated list. Requests without an Origin header are accepted. Browser preflight returns 200 for allowed origins.
- Configure CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on the server. CLOUDINARY_URL takes precedence. Set CLOUDINARY_ASSET_FOLDER, CLOUDINARY_RESUME_FOLDER (default `ACE-students-resumes`), and CLOUDINARY_PROJECT_ASSET_FOLDER (default `ACE-project-images`) to match your deployment folders. Text-only edits need no Cloudinary settings.
- Automatic Sheets appends remain disabled. An explicit sync uses GOOGLE_SHEET_WEB_APP_URL. VITE_CONTACT_FORM_WEB_APP_URL is a temporary server-side compatibility fallback. Provision the new setting before removing the old one. CSV imports use GOOGLE_SHEET_CSV_URL with a local fallback at `src/scripts/sheet_data.csv`. Use HTTPS endpoints.
- Admin invitations and password recovery default to live mail via Brevo (configure all required mail environment variables before starting).

## Request flow

`server.js` loads settings and owns connection, listener and shutdown. `app.js` builds Express without opening a socket. `dependencies.js` connects repositories and provider clients to services, controllers and guards. Routes handle middleware ordering. Controllers handle HTTP. Services coordinate business rules. Only repositories work with model queries. Model hooks validate documents and hash modified passwords. Use the application services for new workflows. Keep operational scripts outside the web process.

## API

| Method and path | Access | Behavior |
|---|---|---|
| GET / and GET /api/health | Public | Welcome and process health |
| POST /api/auth/login | Public | Active admins get a token and profile. A temporary password only authorizes setup |
| POST /api/auth/password/setup | Setup grant | Set the initial password |
| POST /api/auth/password/forgot/{request,verify,complete} | Public | Request a code, verify it and redeem the reset grant |
| POST /api/auth/password/change/{request,verify,complete} | Admin | Confirm the current password, verify a code and redeem the change grant |
| POST /api/auth/students/login | Public | Student email and password return a token, profile, and HTTP-only cookie |
| POST /api/auth/students/logout | Public | Clears the student auth cookie |
| GET /api/auth/me | Admin | Current admin account profile |
| GET and POST /api/admins | Super admin | Search managed accounts or invite one without providing a password |
| POST /api/admins/:id/resend-invite | Super admin | Replace a pending invitation |
| GET, PUT and DELETE /api/admins/:id | Super admin | Read, edit or remove an administrator. Email and password edits are disabled here |
| PATCH /api/admins/:id/toggle-block | Super admin | Toggle or explicitly set isBlocked |
| POST /api/contact | Public | JSON or multipart. Returns 201 for a new submission or 200 with duplicate set to true |
| GET /api/contact and GET /api/contact/:id | Admin | Paginated submissions, filtered statistics and detail |
| PATCH /api/contact/:id/status | Admin | Validate a transition or evaluation edit and append history |
| GET and POST /api/students | Admin | List or create ACE profiles |
| PATCH /api/students/:id | Admin | Edit a profile or replace its photo |
| GET /api/students/profile | Student | Fetch the authenticated student's profile |
| PATCH /api/students/profile | Student | Update `github`, `linkedin`, `photo` (JPEG/PNG/WebP), and/or `resume` (PDF) up to 5 MB each |
| DELETE /api/students/profile/resume | Student | Remove the authenticated student's resume |
| GET and POST /api/projects | Student | List or create student projects (`coverImage` required, up to 5 `screenshots`) |
| GET and DELETE /api/projects/:id | Student | Fetch or soft-delete a student's own project |

Send a Bearer token in Authorization for admin routes. Student routes accept either `Authorization: Bearer <jwt>` or the student login cookie. Student tokens are rejected on admin routes and vice versa. The four contact routes also support `/api/contact-form`.

### Enquiries

Public submissions require name, email, phone and isBrototypeStudent. Boolean and yes/no values are accepted. Brototype students also supply batchNumber and a supported domain from [the validator](src/validators/contact.js). Message is optional. Matching email or phone prevents a second public submission.

List filters include search, domain, isBrototypeStudent, lifecycleStatus, sheetSyncStatus, legacy status, startDate and endDate. Both dates use IST calendar days, inclusive of the end date. The default page has 20 results sorted by newest first. The stats object contains total, brototype, general and byStatus for all matching rows before pagination.

See [the transition table](src/policies/enquiry.js) for the ten statuses. SCHEDULED requires scheduledAt. SELECTED and REJECTED require feedback. Optional meetLink and notes are recorded with the authenticated actor. An explicit adminOverride or override=true skips the transition restriction while preserving required inputs.

### Students and Projects

Manual creation requires aceId (ACE100 through ACE999), name, batch and stack. Email, GitHub and LinkedIn are optional. Existing incomplete profiles remain editable. Use search, incomplete=true, page and limit on the list. Upload one JPEG, PNG or WebP file up to 5 MB in the multipart photo field. Direct writes to photoUrl and photoPublicId are rejected. The server retains older assets and discards a newly uploaded photo only on explicit database rejection.

Student profile edits allow `github`, `linkedin`, `photo` (JPEG, PNG or WebP up to 5 MB), and `resume` (PDF up to 5 MB).

Project routes require a `student` role token (`npm run --silent student:token -- <studentMongoId>` generates a local testing token). `POST /api/projects` accepts `multipart/form-data` with `name`, `description` (at least 6 characters), required `coverImage`, optional `status` (`IN_PROGRESS`, `COMPLETED`, or `ARCHIVED`), `github`, `liveLink`, `explanationLink`, and up to five `screenshots` (JPEG, PNG, or WebP, max 5 MB each).

## Tests

Run `npm test` with MongoDB listening on 127.0.0.1 port 27017. Tests generate temporary database names, synthetic users and local HTTP listeners on random ports. They ignore the deployment database settings and mock remote providers. Run `npm run test:students` for focused photo and roster checks. The architecture test checks source boundaries. The frontend has separate `npm test`, `npm run build` and `npm run lint` commands.

## Maintenance

Run commands explicitly from the backend directory. The scripts are safe to import. They disconnect on completion and report counts or a sanitized failure. Production rollout requires no migration, seed, data copy or change to stored password hashes.

| Command | Required inputs and effects |
|---|---|
| `npm run seed:admin` | ADMIN_EMAIL identifies the root. New accounts also need ADMIN_NAME and ADMIN_PASSWORD. ADMIN_PHONE is optional. Repeat runs repair flags, role and missing phone without changing the password. |
| `npm run seed` | Uses an explicit test database outside production. Ensures root and three synthetic admins and adds 32 sample submissions, skipping existing email or phone matches. |
| `npm run seed:clean` | Previews the contact collection before clearing and reseeding. |
| `npm run import:sheet` | Imports from CSV. Skips duplicates matching email, phone and message together. DD/MM/YYYY timestamps use server local time. |
| `node src/scripts/markCurrentEnquiriesAsBrototype.js` | Previews the category change in the explicit MONGODB_DB_NAME. |
| `npm run sync:test-db` | Previews SOURCE_DB_NAME to TARGET_DB_NAME using MONGODB_URI. Set CLONE_COLLECTIONS to students, contactsubmissions or both separated by a comma. Test fixtures replace identities and remove contact details and free text. Administrator records are excluded. |
| `npm run student:token -- <studentMongoId>` | Prints a local testing JWT for a student ID using `JWT_SECRET`. |

Cleaning, bulk category changes and copying require both `--apply` and `--confirm=<exact-database-name>` for writes. Pass flags to npm scripts after `--`. For copies confirm TARGET_DB_NAME. For other commands confirm MONGODB_DB_NAME. Sample and copy targets must include a separate test segment such as `ace-test`. Review the preview before applying. A copy stages all selected collections and verifies counts before replacement. Each rename is atomic individually. An interruption between renames can leave a partially published set. Make a backup before replacing valuable test data.

## Rollout and rollback

Verify the required configuration in each environment. Run both suites and smoke-test login, enquiries, admins, student auth/profile/projects and student edits before deployment. Roll back application code together with its matching configuration if HTTP behavior regresses. A code rollback cannot reverse external uploads or maintenance writes.
