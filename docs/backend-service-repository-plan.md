# ACE Admin Portal backend refactor

**Original design • `fix/backend-service-repository-refactor` • baseline `57f6c96` from `test`**

All nine phases are complete. See the [implementation record](backend-refactor-checklist.md#implementation-record) for the delivered functions, commits, tests and intentional changes. The remaining text describes the original design against the baseline revision. Use the [current backend guide](../backend/README.md) for setup and commands.

The goal is to make each use case testable without starting Express or connecting to MongoDB. A developer should be able to change a student upload rule in one service, change a MongoDB projection in one repository, or change an HTTP response in one controller without editing all three.

[Open the numbered function checklist](backend-refactor-checklist.md). Use it to assign work and record tests and commits. This document describes the behavior each task must preserve. The baseline already includes ACE Students and the latest enquiry workflow. No separate call-status endpoint, helper or backfill exists here. Do not reintroduce them.

**Scope.** 15 business operations (2 auth, 6 admin, 4 enquiry, 3 student), 4 additional paths through the contact alias, and 2 utility endpoints give 21 method/path bindings. Every business operation gets a service and every data access goes through a repository. A pure validator, logger, health response or third-party adapter does not need an artificial repository. Configuration cleanup is a separate, tested delivery step. Comments should explain a non-obvious rule without retaining obsolete code or credentials.

## Contents

1. [Architecture and boundaries](#1-architecture-and-boundaries)
2. [Test isolation and HTTP contracts](#2-test-isolation-and-http-contracts)
3. [Students and Cloudinary](#3-students-and-cloudinary)
4. [Authentication and authorization](#4-authentication-and-authorization)
5. [Administrator management](#5-administrator-management)
6. [Enquiries and history](#6-enquiries-and-history)
7. [Google Sheets](#7-google-sheets)
8. [Runtime and shared functions](#8-runtime-and-shared-functions)
9. [Maintenance scripts and tests](#9-maintenance-scripts-and-tests)
10. [Delivery and rollback](#10-delivery-and-rollback)

## 1. Architecture and boundaries

Keep Node.js, Express 4, JavaScript ES modules, Mongoose, the existing schemas and the current frontend. Use small modules with named functions. No framework migration, generic CRUD base class, dependency injection library, new collection, index change or data backfill is required.

```text
HTTP route → middleware → controller → service → repository → Mongoose
                                         │
                                         ├─ pure policies and validators
                                         └─ Cloudinary / Sheets / JWT adapters
CLI command ──────────────────────────→ service → application or maintenance repository
```

### Proposed file map

Paths below are relative to `backend/src`. Keep existing names when moving responsibilities out of a file.

```text
app.js, server.js, dependencies.js
config/         env.js, db.js, corsOptions.js
routes/         apiRoutes.js, authRoutes.js, adminRoutes.js, contactRoutes.js, studentRoutes.js
middleware/     authMiddleware.js, studentPhoto.js, validateContact.js, errorHandler.js, notFound.js
controllers/    authController.js, adminController.js, contactController.js, studentController.js
services/       authService.js, adminService.js, contactService.js, studentService.js,
                sheetSyncService.js, maintenance/ (only where a CLI has workflow logic)
repositories/   adminRepository.js, contactRepository.js, studentRepository.js,
                maintenanceRepository.js
integrations/   cloudinaryClient.js, googleSheetsClient.js, tokenProvider.js
policies/       adminAccess.js, enquiryLifecycle.js
validators/     admin.js, contact.js, student.js
presenters/     admin.js, contact.js, student.js
errors/         applicationError.js, persistenceError.js
utils/          submissionDateRange.js, logger.js, asyncHandler.js
models/         Admin.js, ContactSubmission.js, Student.js
scripts/        existing command entry points
```

| Owner | Contract | Code that belongs elsewhere |
|---|---|---|
| Routes and middleware | Choose method, path, authorization, body parser and upload limits. | Business decisions, model reads and document saves. |
| Controller | Parse external input, call one use case, choose status and response shape. Pass only required actor fields. | Mongo queries, password hashing, SDK calls and state transitions. |
| Service | Own one workflow, including validation that depends on stored state, side effects and failure recovery. | Express objects, Mongo operators, SDK response formats. |
| Repository | Accept explicit criteria, build queries, own projections, indexes via existing models, atomic writes and persistence error translation. | HTTP status codes, role policy, Cloudinary calls. |
| Model | Own persistence types, defaults, indexes, schema validation and required hooks. | HTTP labels, request parsing and cross-system coordination. |
| Presenter | Build the existing response data from plain records with an explicit field list. | Reads, writes and identity decisions. |
| Integration | Encapsulate one SDK or remote endpoint, convert its errors and return only the needed values. | Student, admin or enquiry database writes. |

**Wiring.** Build dependencies once in `dependencies.js`. Use factories such as `createStudentService({ students, photos, logger })` and `createStudentRepository({ Student })`. Keep the default app export during migration. Give tests a `createApp(deps)` path that never opens a listener or production connection on import. Unit tests can supply small fake objects. Use JSDoc on inputs and returns where a shape crosses a module boundary.

**Read contract.** Repositories return plain records, arrays, counts or explicit absence. Convert hydrated documents inside the repository. Introduce `lean()` only after tests prove that defaults, virtuals, IDs, dates and missing legacy fields still serialize correctly. Avoid a generic `find(query)` that forces services to assemble Mongo filters.

**Write contract.** Keep Mongoose-specific operations inside repositories. For a workflow that needs a validated, unsaved document across an upload or policy check, use a request-local prepared write. Its public surface is a plain snapshot and a narrow `commit(patch)` function that closes over the loaded document. Never cache it, return it over HTTP or store it on a singleton. Single-command operations such as recording a successful Sheets sync use a direct repository method. Preserve document hooks and avoid a second read just to save.

**Dependencies.** Services may call their repositories and integration adapters. Repositories never call services. Share the admin repository between auth and admin management. Extract a helper only when behavior is actually identical. Keep endpoint-specific validation and pagination semantics explicit.

## 2. Test isolation and HTTP contracts

**First implementation task.** [getDatabaseName and connectDB](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/db.js) use `MONGODB_DB_NAME` when present, otherwise `ace` in production or `ace-test` in other environments. [runTotalApplicationTest](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js) connects, seeds an admin, deletes matching records and runs writes. A shared `ace-test` database is also unsuitable for this suite. Inject an isolated connection and verify its actual database name before setup or cleanup. Never run the clone command to prepare unit tests.

1. Add `test/helpers/testDatabase.js` with an explicit local Mongo connection and a generated test-only database name. Bind the three models to that connection. Refuse real database names or nonlocal hosts before seeding or deleting anything. Close the connection and remove only the database created by this run in teardown.
2. Pass test repositories, a deterministic clock, fake photo and Sheets clients, and a test token provider into the app. Use real Express routes for HTTP tests, including middleware. Keep isolated repository tests with actual Mongoose indexes initialized.
3. Capture response fixtures using synthetic data before extracting each feature. Compare HTTP status, message, property names, omitted fields, date serialization, authorization, side-effect counts and database state. Normalize only generated IDs and timestamps. Never record passwords, tokens, live records or upload bytes.
4. Keep the current frontend clients in [frontend/src/api](../frontend/src/api) as the compatibility reference. No UI edits, new endpoints or frontend request changes are part of this plan.

### Invariants to test before moving code

| Contract | Expected behavior |
|---|---|
| Student list | Default limit 20. Strict query validation. Page clamps to the last available page. Empty result has `pages: 0`, `page: 1`. Response has `success, data, total, pages, page`. |
| Admin and contact lists | Defaults 10 and 20 respectively. Existing coercion and limit cap of 100. Empty result has at least one page. Preserve requested page and `count` for returned rows. |
| Student writes | 201 for create, 200 for update. Both return `{ success, id }`. The frontend refreshes the student query after saving. |
| Contact writes | New submission 201, duplicate 200 with `duplicate: true`. Lifecycle changes return a formatted updated submission in `data`. |
| Auth and admin | Preserve normalized email, token and profile envelopes. Keep each endpoint's current `id` and `_id` fields. Exclude passwords on every public response. |
| External calls | Student text edits make zero Cloudinary calls. Contact submission currently makes zero Sheets calls because the trigger is commented out. Keep that behavior. |

## 3. Students and Cloudinary

Start here as the first feature. [studentController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js) combines input parsing, queries, validation, upload, persistence, error mapping and cleanup. [studentPhotos.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/studentPhotos.js) already provides a useful SDK boundary. Keep uploads on the backend.

### Route and function map

Move the three bindings from `apiRoutes.js` to `studentRoutes.js`, mounted at `/api/students`. Keep `protectAdmin` before Multer. Bind POST and PATCH separately so a missing edit ID can never turn an edit into a creation.

| Current entry | Proposed calls | Outcome and key test |
|---|---|---|
| GET /api/students · `listStudents` | Controller → `parseStudentList` → `studentService.listStudents(criteria)` → `students.countMatching` and `students.findPage` → `presentStudent`. | 200. Verify search + incomplete + last page together. No private metadata. |
| POST /api/students · `saveStudent` | `createStudent` → `parseStudentFields` → `studentService.createStudent(fields, photo)` → `students.prepareCreate` → `persistStudent`. | Require ACE ID, name, batch and stack. Reject an invalid record before uploading. Duplicate ACE ID returns 409. |
| PATCH /api/students/:id · `saveStudent` | `updateStudent` → validate document ID → parse supplied changes → `studentService.updateStudent(id, changes, photo)` → `students.prepareUpdate` → `persistStudent`. | Missing document 404. Accept photo-only edits. Preserve omitted fields and allow assigning an ID to an incomplete profile. |
| `invalid(res, message)` | Replace with an input error handled by HTTP middleware. | Keep the existing 400 message and envelope. |

### Supporting functions

- **`parseStudentList(query)`** accepts a search string up to 100 characters, boolean strings for incomplete, positive decimal page and limit with the current digit cap, and limit at most 100. Return typed criteria. Reject arrays, objects, zero and malformed numbers.
- **`parseStudentFields(body, { mode, hasPhoto })`** whitelists `aceId, name, batch, stack, email, github, linkedin`. Preserve current length limits of 6, 120, 40, 100, 254, 2048 and 2048 respectively. Trim string values. Reject direct photo URLs, public IDs, unknown fields and empty required values. Preserve the distinction between omitted and explicitly cleared optional fields. Reject an empty patch without a file.
- **`buildStudentFilter(criteria)`** is private to the student repository. Escape search characters for literal case-insensitive matching across name, ACE ID, batch, stack and email. Match null or missing IDs for incomplete profiles. Both read operations must use identical criteria.
- **`countMatching(criteria)`** returns the total. The service computes pages and clamps the page before **`findPage(criteria, { offset, limit })`** reads the approved fields, ordered by newest creation time and then descending document ID. Keep the two queries because clamping depends on the count.
- **`prepareCreate(fields)`** creates an unsaved document. **`prepareUpdate(id, changes)`** loads once and applies only supplied changes. Both validate the proposed document before calling an external provider and return a request-local write. Preserve Mongoose validation error messages and their ordering.
- **`persistStudent(write, photo)`** is the shared service function. If a photo is present, upload only after validation, then call `write.commit(photoReference)`. Otherwise call `write.commit()` without touching the existing photo. Return the saved ID. The repository maps duplicate ACE ID errors, validation failures and unknown failures separately.
- **`isWebUrl(value)`** remains a pure model validator for optional HTTP(S) URLs without embedded credentials. Keep the ACE ID pattern `^ACE[1-9]\\d{2}$`, conditional required rule, partial unique index and `isIncomplete` calculation. Preserve case and whitespace rules. Never assign generated ACE IDs.
- **`presentStudent(record)`** exposes the currently serialized ID fields, profile details, timestamps and incomplete flag. Hide `photoPublicId`, model internals and any unknown historical fields. Test against a record with extra metadata.

### Photo handling and failure recovery

| Current function | Proposed location and responsibility |
|---|---|
| `matchesImage(file)` | Keep as a pure upload helper. Check MIME and matching JPEG, PNG or WebP signature. Save invalid-signature and empty-file tests. |
| `receiveStudentPhoto` | Keep in middleware. Preserve memory storage, one `photo`, 5 MiB cap, max seven text fields and 8 KiB per field. Keep 413 for size, 400 for malformed upload. JSON text-only requests still work. |
| `hasCloudinaryConfig(env)` | Move to configuration. Accept the existing URL or complete three-part configuration. A missing configuration must not break text-only use. |
| `getCloudinary()` | Move to `integrations/cloudinaryClient.js`. Initialize once per configured adapter on first use. Preserve URL precedence, HTTPS, current folder and support for injected clients. |
| `uploadStudentPhoto(file)` | Expose as `photos.upload(file)`. Keep random public IDs under `ace/students/`, configured Media Library folder, allowed formats and overwrite disabled. Check the returned ID and HTTPS URL. Return only `photoUrl` and `photoPublicId`. |
| `discardStudentPhoto(publicId)` | Expose as `photos.discard(publicId)`. The service decides when cleanup is appropriate. Use only the newly uploaded ID. Never delete the student's previous photo as part of this refactor. |

| Failure | Required result |
|---|---|
| No configuration or provider rejects upload | 503 or 502 respectively. No database write. Keep the prior image. |
| Upload succeeds and MongoDB explicitly rejects the write | Attempt to discard just the new asset for duplicate or validation rejection. If folder permissions prevent deletion, log an actionable, sanitized reference while preserving the original response. |
| Database timeout with uncertain commit | Avoid deleting a possibly referenced asset. Log the failed operation for reconciliation. No automatic retry of a create operation. |
| Existing student replaces a photo successfully | Store the new URL and public ID together. Keep existing retention behavior. Any change to delete permissions or old-asset retention needs separate scope. |

**Tests.** Keep [studentApi.test.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/test/studentApi.test.js). Add service tests with spies for operation order, no-provider edits, failed cleanup and uncertain commits. Exercise the actual router for auth before multipart parsing. Keep concurrent duplicate-ID testing against MongoDB and verify repeated emails remain legal.

## 4. Authentication and authorization

Sources include [authController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/authController.js), [authMiddleware.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/authMiddleware.js) and [Admin.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Admin.js).

| Current entry | Proposed destination and behavior | Acceptance test |
|---|---|---|
| POST /api/auth/login · `login` | Controller validates required email/password. `authService.login(credentials)` normalizes email, calls `admins.findForLogin(email)`, checks password, then blocked status, then creates token and profile. | 400 missing, 401 identical response for unknown user or wrong password, 403 blocked after a valid password, 200 returns token and public profile. |
| `generateToken(admin)` | `tokenProvider.sign(claims)` receives ID, email, role and computed super-admin flag. Centralize JWT configuration and expiry. | Existing tokens remain valid under the same secret and expiry policy. Ensure the token and profile agree. |
| `protectAdmin` | Middleware extracts Bearer token. `authService.authenticate(token)` calls `tokenProvider.verify` and `admins.findById`. Attach a password-free actor containing `id`, `_id` and fields needed downstream. | Missing, invalid, expired and removed-account cases remain 401. Blocked actor remains 403. Recheck the database on each protected request. |
| `requireSuperAdmin` | Middleware calls `adminAccess.isSuperAdmin(actor)`. Preserve the explicit flag, exact legacy role and normalized configured root email. | 401 without actor, 403 ordinary admin. Test all three existing super-admin paths independently. |
| GET /api/auth/me · `getMe` | `authService.getProfile(actor)` and `presentAuthProfile`. Initially preserve the second lookup and 404 branch. Later reuse the authenticated snapshot only if the small change in deletion timing is accepted. | Return ID, email, name, role, phone default, computed privileges and blocked flag. No password or token on this endpoint. |
| `adminSchema.methods.comparePassword` | Keep bcrypt comparison encapsulated in the model. `findForLogin` returns a safe snapshot plus a private `matchesPassword(candidate)` capability. Only this query selects the stored credential. | Verify comparison works for existing and newly created accounts. No raw document is serialized. |
| `adminSchema.pre('save')` | Make the model the single hashing owner after testing all writers. Pass validated plaintext from creation and password changes through document save. Keep non-password edits from rehashing. | Test create, update, unrelated save, seed and login together. Verify exactly one hash per password change. |

**Password migration order.** Controllers currently hash before saving, and the model also has a hook with a pre-hashed-value check. Inventory every writer first. Move controller and seed writers to one consistent path in a single tested change. Remove the hash-shape shortcut only after confirming no writer still submits pre-hashed input. Do not rewrite stored passwords. Keep production configuration changes separate from code movement. Schedule C01–C12 in the linked checklist, with explicit deployment checks for configuration changes.

## 5. Administrator management

Keep [adminRoutes.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/adminRoutes.js) behind both guards. Share the repository with authentication. Use [adminController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js) as the response reference.

| Current entry | Service and repository sequence | Preserve and test |
|---|---|---|
| GET /api/admins · `getAdmins` | `parseAdminList` → `adminService.listAdmins` → `admins.listManaged(criteria, rootEmail)`. Count and fetch in parallel with the same filter. | Exclude root email and flagged super-admins. Preserve active/blocked, case-insensitive name/email/phone/role search, allowed signed sort fields and newest-first fallback. |
| `validateAdminPassword` | Move to `validators/admin.js`. Share between creation and nonempty password replacement. | Required, minimum eight, no whitespace, lower, upper, digit and special character. Keep first-failure ordering and messages. |
| POST /api/admins · `createAdmin` | `parseAdminCreate` → `adminService.createAdmin` → `admins.emailExists(normalizedEmail)` → `admins.create(fields)`. | Normalize email, require trimmed name, default phone and role, set flags to false server-side. Return 201. Duplicate precheck and unique-index conflict both return 409. |
| GET /api/admins/:id · `getAdminById` | `adminService.getAdmin(id)` calls `admins.findById` with a safe projection. | 400 malformed ID, 404 absent, 200 safe profile. Avoid inadvertently applying list exclusions to detail. |
| PUT /api/admins/:id · `updateAdmin` | `adminService.updateAdmin(actor, id, changes)` → `admins.prepareEdit(id)` → validate policy and changed email → `admins.emailExists(email, excludingId)` when needed → commit allowed changes. | Preserve partial update semantics, own-block prevention, optional password, explicit phone clearing, boolean handling, ID aliases and updated timestamp. |
| PATCH /api/admins/:id/toggle-block · `toggleBlockAdmin` | `adminService.setBlocked(actor, id, requested)` uses `admins.prepareEdit`, checks restricted targets, commits only the block field. | Explicit boolean sets state. Missing boolean toggles current value. Preserve self and root protections, response message and shape. Test both directions. |
| DELETE /api/admins/:id · `deleteAdmin` | `adminService.deleteAdmin(actor, id)` validates target, loads safe record, checks policy and calls `admins.deleteById`. | Reject self/root/flagged targets, distinguish missing IDs, preserve 200 message. No unrelated deletes. |

**Shared helpers.** `normalizeEmail`, `isSuperAdmin`, `isProtectedTarget` and `assertCanManageTarget(actor, target, action)` should be named for their different purposes. The current route guard, list exclusion, PUT and toggle/delete policies differ. Pin each in tests. Do not silently broaden access or reinterpret a display role. Review policy alignment separately. Keep create, update, toggle and list presenters distinct where their existing fields differ.

## 6. Enquiries and history

The main source is [contactController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js). Treat the public form, paged reads, filtered statistics and lifecycle as four separate workflows. Keep the same router mounted at both `/api/contact` and `/api/contact-form`. Only POST is public. Do not turn onboarding into automatic student creation.

### Public form

| Current function | Proposed breakdown | Acceptance test |
|---|---|---|
| `validateContactForm` | Keep an Express wrapper after `upload.none()`. Move parsing to `parseContactForm(body)` in `validators/contact.js`. Return a sanitized value or ordered field errors. Share the existing `DOMAIN_OPTIONS` catalogue. | 400 with the first message and full `errors` object. Reject invalid domain and missing batch for Brototype, ignore those fields for general applicants. |
| POST /api/contact · `submitContactForm` | `contactService.submitContact(fields)` calls `contacts.findDuplicate({ email, phone })`. If found, return a duplicate outcome. Otherwise `contacts.createSubmission(fields)` writes once using model defaults. | Duplicate email **or** phone returns 200 and creates nothing. A new record returns 201 and only the existing public fields. No external calls. |

Keep name length 2–70 and its current character rules, normalized email up to 150 characters, phone with 10–15 digits, yes/no category, conditional 2–30 character batch, case-insensitive domain matching with canonical output and optional message up to 2,000 characters. Use the form's stricter validation rather than relying only on schema limits. The repository must not accept arbitrary request fields.

The duplicate check is a read followed by creation. It does not guarantee uniqueness under concurrency. Preserve the current behavior here. A stronger guarantee would require an independent data review because the CSV import uses a different duplicate key.

### Read path

| Current function | Proposed destination | Acceptance test |
|---|---|---|
| GET /api/contact · `getContactSubmissions` | `parseContactList(query)` → `contactService.listContacts(criteria)` → `contacts.listPage(criteria)` → `formatSubmission` per row. The repository privately builds one Mongo filter and runs count, page read and grouped aggregation in parallel. | Return matching count, page, total, stats and formatted records. Test multiple simultaneous filters, defaults, aliases and empty pages. |
| GET /api/contact/:id · `getContactSubmissionById` | Validate the route ID. `contactService.getContact(id)` calls `contacts.findById(id)`. Use the same presenter as list and mutation results. | Invalid ID 400, missing ID 404, success 200. No write on reads. |
| `formatSubmission` | Move to `presenters/contact.js`. Accept a plain snapshot, copy it, and provide legacy history when empty. | Preserve nested history IDs, timestamps and public fields. Formatting twice must not mutate the record or append entries. |
| `midnight`, `submissionDateRange` | Keep the IST calendar arithmetic in a pure date helper. Expose neutral `fromInclusive` and `untilExclusive` bounds to the repository, which maps them to Mongo operators. Update direct helper tests or retain a thin compatibility wrapper. | Date-only inputs, ISO instants, implicit IST, leap day, end-of-month, one-sided ranges and reversed/invalid input. |
| `summarizeContactStats` (extract from list) | Repository groups the entire filtered result by lifecycle and category, defaulting missing status to ENQUIRED. Return neutral rows to a pure service helper. Initialize all ten status counts to zero and fold rows into `stats.total`, `stats.brototype`, `stats.general` and `stats.byStatus`. | Empty results, missing statuses, unknown statuses, mixed categories and multiple pages. `yes` counts as Brototype, all others as general. Unknown statuses contribute to category totals without adding a new status key. |

**Filter parity checklist**

- Resolve `lifecycleStatus` and `sheetSyncStatus` independently. Preserve legacy `status` fallback for each, including case conversion and the handling of `all`.
- Accept `yes` / `brototype` and `no` / `general` as existing category aliases. Match trimmed domain and the correct date range.
- Apply identical filters to count, page and group queries. Sorting and pagination apply only to the row query. For 23 matches with a limit of 20, page 2 must show 3 rows and statistics for all 23. Track the three queries separately before considering optimization.
- Search name, email, phone, batch number and domain. Preserve current sort semantics with default `-createdAt`. Admin and enquiry searches currently use regex patterns while student search escapes special characters. Do not change that distinction inadvertently.
- Example for December 2026 IST: include UTC instants from `2026-11-30T18:30:00Z` up to but excluding `2026-12-31T18:30:00Z`. Month/year controls still send ordinary start and end dates.

### Lifecycle write path

**PATCH /api/contact/:id/status · `updateEnquiryStatus`**

| Function to extract | Input → result | Rule to pin in tests |
|---|---|---|
| `parseLifecycleRequest` | Body and query → normalized target, override indicator and raw optional edits. | Recognize both existing override forms, boolean `adminOverride` and string query `override=true`. Invalid target fails before read. |
| `contacts.prepareLifecycleEdit` | Document ID → snapshot and write handle, or absence. | Load once. Missing is 404. Missing lifecycle state defaults to ENQUIRED. |
| `assertTransition` | Current, target and override → allowed or typed failure. | Move all ten statuses and the transition table from the model to a pure policy module shared by schema and service. Preserve reconsideration, terminal rules and override semantics. |
| `normalizeEvaluation` | Target, schedule, meeting link, feedback and notes → validated trimmed values. | SCHEDULED needs a valid datetime. SELECTED and REJECTED require feedback. Preserve absent versus explicitly empty meeting link. Override does not skip required inputs. |
| `buildLifecycleChange` | Existing state plus normalized changes → exact changed fields or no-op error. | Use feedback only for SELECTED or REJECTED. Clear prior feedback on other state changes except ONBOARDED. Preserve on same-state edits without a new decision. Accept changed scheduling details, changed decision feedback or new notes. Reject a true no-op. |
| `initialHistoryEntry` | Legacy record and clock → fallback entry. | Keep model-created system history distinct from the candidate fallback. Reading never persists fallback history. The first successful edit materializes it once if necessary. |
| `buildHistoryEntry` | Previous and new state, actor, values and clock → audit entry. | Carry actor ID, name, email, changed time, feedback, notes, schedule and link. Actor is derived from authentication. |
| `contactService.updateLifecycle` | ID, normalized command and actor → saved snapshot. | Run rules in current order, then perform a single commit. Failed validation produces neither a write nor an audit entry. |
| `commitLifecycle` | Field changes and history additions → persisted record. | Keep the existing history tracking and document save inside the repository. Verify one saved history entry per successful change plus legacy initialization if needed. |

**Concurrency test.** Exercise two edits to one lifecycle record using separate local test requests. Record the actual history and conflict behavior. Verify that a later read reflects persisted state and no unrelated fields are overwritten. Version checks, new conflict responses or retries require separate review.

### Transition fixtures

| From | Allowed standard targets |
|---|---|
| ENQUIRED | CONNECTED, FOLLOW_UP_REQUIRED, REJECTED_ON_CALL |
| CONNECTED | FOLLOW_UP_REQUIRED, PREPARATION, FORGE, SCHEDULED, REJECTED, REJECTED_ON_CALL |
| FOLLOW_UP_REQUIRED | CONNECTED, PREPARATION, FORGE, SCHEDULED, SELECTED, REJECTED, REJECTED_ON_CALL, ONBOARDED |
| PREPARATION | FOLLOW_UP_REQUIRED, FORGE, SCHEDULED, REJECTED |
| FORGE | FOLLOW_UP_REQUIRED, SCHEDULED, SELECTED, REJECTED |
| SCHEDULED | SELECTED, REJECTED |
| SELECTED | ONBOARDED |
| REJECTED | CONNECTED |
| REJECTED_ON_CALL | CONNECTED |
| ONBOARDED | None |

Use independent expected fixtures for all 100 source and target pairs (10 × 10). Test diagonal cases as evaluation edits and verify invalid transitions with and without the existing override.

## 7. Google Sheets

[syncToGoogleSheets](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/googleSheetService.js) currently constructs the provider request and updates MongoDB in one function. The invocation in the contact controller is commented out. Preserve that disabled state. Remove the unused controller import and dead scheduling block after adding a zero-call test. Do not add a queue, cron task or automatic retries.

| Proposed function | Owner and work | Test |
|---|---|---|
| `buildSheetForm(submission)` | Adapter maps name, email, phone and category. Include batch/domain only when appropriate and message when present. | Assert exact outbound keys for both applicant categories. |
| `appendSubmission(form)` | Sheets adapter owns URL resolution, fetch, POST, redirect handling, body reading and provider error conversion. | Stub fetch for success, non-2xx and transport error. No live requests in tests. |
| `syncToGoogleSheets(submission)` | Service coordinates a single explicit attempt and returns the current success or failure shape. | Call the provider once. Track elapsed time without logging personal data or provider response bodies. |
| `contacts.recordSyncSuccess(id, at)` | Repository sets synced state, time, clears error and increments attempt count. | Verify all updates in one command. |
| `contacts.recordSyncFailure(id, reason)` | Repository sets failed state, records a bounded reason and increments attempts. | If bookkeeping fails, keep the original outcome visible. Test a successful remote append followed by a database failure separately. Do not blindly resend. |

Keep the inbound CSV import independent of the outbound sync. Remove deployment-specific URLs under C06 after verifying the environment settings. Re-enabling automatic Sheets sync remains outside this change.

## 8. Runtime and shared functions

| Current entry | Refactor steps | Verification |
|---|---|---|
| `app.js` composition | Extract `createApp(dependencies)`. Preserve Helmet, CORS, preflight, request logging, JSON and URL-encoded parsers, root, routes, not-found and error middleware in that order. | App can be built with fakes without opening a port or touching a database. |
| GET / and GET /api/health | Keep both handlers directly in the HTTP layer. Preserve root message and docs URL, and health status, ISO timestamp and uptime. | 200 on both, with no model or SDK calls. A separate readiness endpoint would be new scope. |
| `apiRoutes` and feature routers | Mount the existing auth, admin and contact routers plus the dedicated student router. Keep the contact alias and middleware order. | Verify all 15 operations plus both utility endpoints and the four alias bindings through the real router. |
| `getDatabaseName`, `connectDB` | Accept explicit URI and database name through the bootstrap configuration. Keep application default database and timeout. Return a connection or propagate an error. CLI and server own process exit. | Stub connection failure and verify intended startup behavior. The current development catch can return undefined. Handle any deliberate change to startup separately. |
| `startServer` | Load configuration before modules consume it, create dependencies, connect, then listen. Factor `shutdown(reason)` out of SIGTERM and unhandled-rejection handlers. | No listener on test import. Idempotent connection and server shutdown, preserving exit codes. |
| `parseOrigins`, `getAllowedOrigins`, `corsOptions.origin` | Preserve dynamic resolution, union of `ALLOWED_ORIGINS` and `CLIENT_URL`, whitespace and trailing slash cleanup, deduplication, no-origin requests, methods, headers, credentials and preflight status. | Test allowed, omitted and rejected origins plus OPTIONS. Do not add static origins. Pin existing error mapping before changing it. |
| `notFound` | Keep a final unknown-route handler returning the existing 404 envelope. | Unknown /api path never reaches an application service. |
| `errorHandler` | Introduce typed application errors and an Express 4 `asyncHandler` that forwards rejected promises once. Keep existing `next(error)` handlers until their route is converted. Check headers already sent. | Preserve endpoint-specific validations and duplicate messages. Return safe 500 responses and no stack in production. |
| `formatMessage`, `logger.info/success/warn/error/debug` | Keep existing logger interface. Centralize formatting and redaction. Carry operation, correlation ID, record ID, duration and outcome. Log failures once at the boundary. | No credentials, request bodies, student contact details, signed URLs or file bytes. Debug remains suppressed in production. |

### Error ownership

- Validators return a field map or throw a named input error. Validate route IDs with a shared, tested helper while preserving each route's wording. Preserve differing validation orders where two inputs can fail simultaneously.
- Repositories translate Mongoose validation, duplicate key and cast failures into persistence errors. Missing document is explicit absence. Services decide whether absence is a 404, a login rejection, or a normal duplicate check.
- Integrations identify unconfigured and failed operations. Services decide cleanup and whether errors should block the caller. Middleware maps the final error into the existing HTTP shape.
- Cover 400, 401, 403, 404, 409, 413, 500, 502 and 503. The current auth catch can treat infrastructure errors as invalid tokens, and CORS errors carry a status that the shared handler may ignore. Pin actual behavior and submit any intentional corrections in separate tests and commits.
- Keep one configuration path for JWT, MongoDB, Bcrypt rounds, root admin identity, CORS, Sheets and Cloudinary. Validate settings at the point they are needed. Do not introduce new hardcoded secrets or silently rotate existing signing configuration.

## 9. Maintenance scripts and tests

Keep CLI commands separate from HTTP. Functions that operate on real data need explicit invocation. Importing a module must never seed, migrate, listen or exit. Reuse the existing CLI names and options. Keep the completed one-time ACE student migration out of this work.

| Existing function | Proposed change | Required fixture or check |
|---|---|---|
| `seedAdmin()` | Extract `ensureRootAdmin(config)`. Use the admin repository for lookup, creation and specific flag/role/missing-phone repair. Move connection ownership to CLI. | First run creates, repeat run preserves credentials and existing profile. No double connection from tests. |
| `seedDatabase({ clean })` | Split into `ensureRootAdmin`, `ensureSampleAdmins`, `seedSubmissions` and `summarizeSeed`. Keep explicit clean behavior in a maintenance-only repository and preserve email-or-phone duplicate rules, generated times and sync fixture fields. | Test repeat runs and explicit clean mode on disposable local data only. Do not run against the shared database. |
| `parseCSV(text)` | Move to a pure CSV module. Lock current quoting, commas, line endings, blank rows and column order with fixtures before changing parser code. | Include a quoted comma and escaped quote. |
| `parseTimestamp(ts)` | Inject a clock for fallback. Preserve existing day/month/year and optional time parsing, including current local-time behavior. | Cover missing time and invalid input. Any change to IST import interpretation needs separate approval. |
| `importFromGoogleSheet()` | Separate `fetchCsv`, local fallback loading, `mapSheetRow`, `contacts.findImportedMatch` and `contacts.createImported`. Preserve normalized phone, batch inference, counsellor, timestamps and synced flags. | Import checks email **and** phone **and** message. Preserve inserted/skipped/total counters, empty input and missing-file failure. No outbound sync. |
| `cloneDatabase()` | Split `sync:test-db` into a CLI, `cloneService.copyCollections` and a maintenance-only repository. Require explicit source and disposable target selection before a destructive run. Enumerate non-system collections, copy data in bounded batches, copy compatible indexes except `_id_`, verify counts, disconnect in finally. No HTTP binding. | Use two local synthetic databases only. Reject identical names, protected targets and absent confirmation before writes. Include empty collections, mid-copy failure, count mismatch and retry. |
| `planClone` and `applyClone` (proposed) | Separate a read-only preview from execution. Define the data and collection allowlist before copying. Exclude actual credentials and personal records from development fixtures. Stage and validate before replacing target data. | Dry run writes nothing. A failed staging step must leave the prior target intact. This changes operational behavior and needs its own review. |
| `markCurrentEnquiriesAsBrototype()` | Keep as an explicit maintenance action. Isolate before/after counts and selective bulk update. Preserve current return shape. | Empty set, mixed categories and second run. Never trigger via HTTP or startup. |
| `assert` and inline checks | Replace ad hoc assertions with Node strict assertions in isolated test suites. Map current checks before deleting the old runner. | Keep the search, category, date, history and admin-list expectations. |
| `runTotalApplicationTest()` | Split into auth, admin, contact and lifecycle suites. Use per-suite fixtures and teardown instead of fixed-account cleanup. Preserve the existing test entry command as a wrapper while transitioning. | All old assertions accounted for. Failures return a nonzero process exit. No CI dependency on Cloudinary, Sheets or the shared database. |

### Proposed test files under backend/test

- `contracts/routes.test.js` covers route bindings, contact alias, guards and response shapes.
- `unit/studentService.test.js`, `unit/authService.test.js`, `unit/adminService.test.js`, `unit/contactService.test.js` and `unit/sheetSyncService.test.js` use fake repositories and providers. Verify both returned values and forbidden side effects.
- `unit/enquiryLifecycle.test.js`, `unit/submissionDateRange.test.js` and `unit/validators.test.js` cover pure rules with fixed times and table-driven cases.
- `integration/{admin,contact,student}Repository.test.js` uses isolated MongoDB. Verify hooks, projections, duplicate handling, concurrent edits and field-only updates.
- Retain `studentApi.test.js` during migration. Add `authApi.test.js`, `adminApi.test.js`, `contactApi.test.js` and `maintenance.test.js` as the monolithic suite is divided.

## 10. Delivery and rollback

Each phase is a proposed review unit. Do not mix unrelated behavior corrections with extraction. Keep every intermediate branch runnable.

| Order | Suggested commit or PR | Done when |
|---|---|---|
| 1 | `test(backend): isolate MongoDB and capture existing API contracts` | The harness refuses application databases. Current routes pass using local fixtures and stubbed integrations. |
| 2 | `refactor(core): separate app composition, config and error handling` | App can be imported without starting services. Root, health, CORS, error and middleware-order checks pass. |
| 3 | `refactor(students): extract student repository and upload workflow` | Student routes use the new pattern. Existing UI works with incomplete profiles, uploads, duplicates and text-only edits. No real asset changes. |
| 4 | `refactor(auth): share admin reads, actor policy and token provider` | Protected routes and auth profiles match captured behavior. Verify all role representations and blocked accounts. |
| 5 | `refactor(admins): isolate management rules and password persistence` | All six admin operations pass. All writers use a single tested hashing path. Seeds and login still work with disposable fixtures. |
| 6 | `refactor(contacts): extract intake, search and response mapping` | Public submission, alias, duplicates, legacy filters, date boundaries, pagination and detail are equivalent. Sheets remains disabled. |
| 7 | `refactor(enquiries): isolate filtered stats and lifecycle decisions` | All 100 transition pairs, decision feedback, statistics, audit history and legacy initialization pass. |
| 8 | `refactor(integrations): separate sheet transport and sync bookkeeping` | Stubbed provider and database failures are covered. No live Sheets side effects. |
| 9 | `refactor(cli): reuse services and confine maintenance writes` | CLI entry points are import-safe. Test and script coverage is reconciled. Remove obsolete imports and temporary wrappers. |

### Review gates for every phase

1. Compare before/after HTTP fixtures for the changed routes. Check that untouched modules still pass. Run backend unit and isolated integration suites, then frontend tests and production build. Recheck the actual admin, enquiry and student workflows against a local test database.
2. Review the import graph. Controllers and auth middleware should have no model queries. Application services should contain no Express objects, Mongoose query chains or provider SDK calls. Keep raw collection operations limited to persistence code and test fixtures.
3. Check database work and external calls against the baseline. Preserve filtered statistics across pages, no duplicate list refresh from backend changes, no upload on text-only edits and no extra Sheets requests. Record query counts before claiming speed gains.
4. Check the diff for credentials, real records, generated images, temporary migrations and unrelated frontend changes. Keep configuration examples and operating documentation current.
5. Revert only the failing review unit if contracts, authorization or write behavior regress. The plan changes no stored formats, so normal rollback is code-only. A code revert cannot undo an external upload or database write. Use isolated fixtures throughout.

### Deliberately separate follow-ups

Review role consistency between admin update paths, concurrent enquiry deduplication, conflicting lifecycle edits, old Cloudinary asset retention, JWT key rotation, regex search behavior and Sheets retry design separately. They involve product behavior, permissions, data or deployment assumptions. C01 still covers validating the current signing configuration and removing duplicate fallback values.
