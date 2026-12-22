# Backend implementation checklist

**Branch** `fix/backend-service-repository-refactor` • **Source revision** `57f6c96` • **Status** Completed locally · 115/115 checked

Use with the [architecture and detailed behavior plan](backend-service-repository-plan.md). Each checked item has a phase reference. See the implementation record below for replacements and test evidence. Mark a row complete only after its tests pass or the decision to retain it is documented.

## Counting rules

- **30 tracked JavaScript files in backend/src at the baseline.** A JavaScript syntax-tree pass found 93 function sites in 27 files. This includes methods, model callbacks, inline predicates, HTTP callbacks and the existing test runner. The remaining three route-only files are covered by W02–W04.
- **93 function checks** (F001–F093), **10 wiring and delivery checks** (W01–W10) and **12 configuration and cleanup checks** (C01–C12) give **115 checkable items**. These numbers measure coverage. They do not estimate effort or count new functions. Wiring and cleanup sometimes touch the same functions. The 15 operations below cross-reference those checks.
- IDs follow the original source locations. Keep an ID when moving or splitting a function. Inline callbacks stay with their owner unless an independent business rule justifies extraction. No separate service file for a callback.
- Source links are pinned to the original revision. The existing separate test file is covered under W08, outside the 93 source sites.

### How to report each update

In the implementing PR, use one line per ID or closely related group. Record **ID → old symbol → final function(s) and file(s) → behavior retained or intentionally changed → test evidence → commit**. Track status as planned, in progress, verified, retained with reason or blocked. Never check a row just because a file was created.

The implementation record groups changes by phase and commit subject.

| Phase | Function checks | Wiring | Cleanup | Total |
|---|---:|---|---|---:|
| 1. Test isolation and baseline | 14 | W01, W08 | C11 | 17 |
| 2. Runtime and shared HTTP | 20 | W06, W07 | C01, C05, C09 | 25 |
| 3. Students and photo uploads | 16 | W05 | C08 | 18 |
| 4. Authentication and access | 6 | W02 | C02 | 8 |
| 5. Admin management | 8 | W03 | C03, C04 | 11 |
| 6. Contact intake, reads and dates | 8 | W04 | C07 | 10 |
| 7. Enquiry statistics and lifecycle | 3 | — | — | 3 |
| 8. Sheets integration | 1 | — | C06 | 2 |
| 9. Maintenance commands | 17 | W09, W10 | C10, C12 | 21 |
| **Total** | **93** | **10** | **12** | **115** |

## API ownership matrix

Every application controller dispatches to a service. All database work uses one of three application repositories. Each repository owns the shape of its queries and writes. Auth and admin share the admin repository. Two separate maintenance modules handle bulk operations and staged cross-database copies.

| Binding under /api | Function ID | Service operation | Repository work |
|---|---|---|---|
| POST /auth/login | F016 | auth.login | admins.findForLogin |
| GET /auth/me | F017 | auth.getProfile | admins.findById, with authentication lookup tracked separately |
| GET /admins | F008 | admin.listAdmins | admins.listManaged |
| POST /admins | F010 | admin.createAdmin | admins.emailExists, create |
| GET /admins/:id | F011 | admin.getAdmin | admins.findById |
| PUT /admins/:id | F012 | admin.updateAdmin | admins.prepareEdit, optional emailExists, commit |
| PATCH /admins/:id/toggle-block | F013 | admin.setBlocked | admins.prepareEdit, commit only the block flag |
| DELETE /admins/:id | F014 | admin.deleteAdmin | admins.findById, deleteById |
| POST /contact | F019 | contact.submitContact | contacts.findDuplicate, createSubmission if new |
| GET /contact | F020, F021 | contact.listContacts, summarizeContactStats | contacts.listPage with shared count, read and aggregation criteria |
| GET /contact/:id | F022 | contact.getContact | contacts.findById |
| PATCH /contact/:id/status | F023 | contact.updateLifecycle | contacts.prepareLifecycleEdit, commitLifecycle |
| GET /students | F025 | student.listStudents | students.countMatching, findPage |
| POST /students | F028, F029 | student.persistStudent (create) | students.prepareCreate, commit |
| PATCH /students/:id | F028, F029 | student.persistStudent (edit) | students.prepareUpdate, commit |

Mount the same four contact operations on /api/contact-form. GET / and GET /api/health stay simple HTTP handlers. The public form, login and utility routes keep their existing access rules. Student and protected enquiry routes require authentication. Admin management also requires the super-admin guard.

## Function ledger

### 1. Test isolation and baseline

- [x] **F001** [app.js L32](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/app.js#L32) · `GET /` — Keep root handler in HTTP routing. Verify 200 with existing message and docs path, no database calls. **(P1)**
- [x] **F006** [db.js L4](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/db.js#L4) · `getDatabaseName` — Centralize database selection in config/env.js. Test override, production and nonproduction defaults. **(P1)**
- [x] **F007** [db.js L8](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/db.js#L8) · `connectDB` — Make connection bootstrap accept explicit settings. Test failure, no implicit test connection and controlled teardown. **(P1)**
- [x] **F064** [testAll.js L15](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L15) · `assert` — Replace local assertion accumulator with node:assert/strict. Verify failures stop and still run teardown. **(P1)**
- [x] **F065** [testAll.js L25](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L25) · `runTotalApplicationTest` — Split runTotalApplicationTest into isolated feature suites. Use disposable MongoDB, ephemeral port and fake integrations. **(P1)**
- [x] **F066** [testAll.js L230](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L230) · `search assertion` — Port search matching expectation into the contact list suite with a synthetic fixture. **(P1)**
- [x] **F067** [testAll.js L241](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L241) · `Brototype assertion` — Port the Brototype-only result predicate. Assert nonempty fixture count before every(). **(P1)**
- [x] **F068** [testAll.js L252](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L252) · `general assertion` — Port general-only predicate. Include a mixed-category fixture to prevent vacuous success. **(P1)**
- [x] **F069** [testAll.js L278](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L278) · `date assertion` — Port date-range inclusion check. Add exact IST boundary fixtures. **(P1)**
- [x] **F070** [testAll.js L437](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L437) · `history schedule check` — Port scheduled entry and meeting-link checks to lifecycle test. **(P1)**
- [x] **F071** [testAll.js L438](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L438) · `history feedback check` — Port selected entry and feedback checks. Add clear-on-transition and retain-on-onboarding cases. **(P1)**
- [x] **F072** [testAll.js L454](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L454) · `admin list check` — Port managed-admin list assertion. Check root exclusion and no passwords. **(P1)**
- [x] **F073** [testAll.js L659](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L659) · `CLI success` — Let Node test runner own success. Close HTTP and Mongo resources before completion. **(P1)**
- [x] **F074** [testAll.js L663](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L663) · `CLI failure` — Let runner own failure code. Verify teardown even when assertion fails. **(P1)**

### 2. Runtime and shared HTTP

- [x] **F002** [corsOptions.js L3](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/corsOptions.js#L3) · `parseOrigins` — Move parseOrigins to config/corsOptions.js as pure parser. Test empty, comma-separated and duplicate origins. **(P2)**
- [x] **F003** [corsOptions.js L6](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/corsOptions.js#L6) · `parseOrigins map` — Keep per-origin trim and trailing slash removal inside parseOrigins. Test repeated trailing slashes. **(P2)**
- [x] **F004** [corsOptions.js L13](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/corsOptions.js#L13) · `getAllowedOrigins` — Inject environment into getAllowedOrigins. Test union of both settings after env loading. **(P2)**
- [x] **F005** [corsOptions.js L22](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/corsOptions.js#L22) · `corsOptions.origin` — Keep origin callback in CORS adapter. Cover absent, accepted and rejected origins plus preflight. **(P2)**
- [x] **F032** [errorHandler.js L3](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/errorHandler.js#L3) · `errorHandler` — Centralize error mapping with explicit HTTP status and safe response fields. Check middleware ordering and headers sent. **(P2)**
- [x] **F033** [errorHandler.js L24](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/errorHandler.js#L24) · `validation messages map` — Move field-message mapping to the persistence error translator. Test ordering and no raw document leakage. **(P2)**
- [x] **F034** [notFound.js L1](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/notFound.js#L1) · `notFound` — Retain unknown-route middleware. Test 404 contract and safe logging without sensitive query values. **(P2)**
- [x] **F046** [apiRoutes.js L12](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/apiRoutes.js#L12) · `GET /api/health` — Keep health in router. Test uptime, timestamp and no integration dependencies. **(P2)**
- [x] **F075** [server.js L11](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L11) · `startServer` — Separate startServer from app construction. Inject config and connection, test startup order. **(P2)**
- [x] **F076** [server.js L14](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L14) · `listen callback` — Keep ready event and startup logging at process boundary. Test a single listener and no secret logging. **(P2)**
- [x] **F077** [server.js L21](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L21) · `unhandledRejection` — Route unhandled rejection into shutdown with nonzero process outcome. **(P2)**
- [x] **F078** [server.js L23](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L23) · `failure close callback` — Await HTTP close and database disconnect before reporting failure. **(P2)**
- [x] **F079** [server.js L27](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L27) · `SIGTERM` — Route SIGTERM into the same idempotent shutdown function. **(P2)**
- [x] **F080** [server.js L29](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/server.js#L29) · `graceful close callback` — Ensure clean shutdown closes both resources once and does not force success on a failed close. **(P2)**
- [x] **F086** [logger.js L11](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L11) · `formatMessage` — Centralize metadata formatting and redaction. Test message, metadata and error objects. **(P2)**
- [x] **F087** [logger.js L28](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L28) · `info` — Keep info logging for operational events. Test secrets and personal fields omitted. **(P2)**
- [x] **F088** [logger.js L31](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L31) · `success` — Keep success logging after successful commits. Test no false positive on rollback. **(P2)**
- [x] **F089** [logger.js L34](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L34) · `warn` — Keep warning logging for expected recoverable failures. Verify no secrets in context. **(P2)**
- [x] **F090** [logger.js L37](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L37) · `error` — Log unexpected errors once. Verify clients receive safe error messages. **(P2)**
- [x] **F091** [logger.js L40](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/logger.js#L40) · `debug` — Keep debug suppressed in production. Verify environment-specific output and sanitized metadata. **(P2)**

### 3. Students and photo uploads

- [x] **F024** [studentController.js L11](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L11) · `invalid` — Retire local response helper after mapping input errors centrally. Test the same 400 envelope. **(P3)**
- [x] **F025** [studentController.js L15](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L15) · `listStudents` — Delegate to studentService.listStudents → countMatching and findPage. Verify incomplete filtering, count and clamping. **(P3)**
- [x] **F026** [studentController.js L19](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L19) · `page and limit every` — Keep page and limit predicate in parseStudentList. Reject arrays, zero, decimals, oversize and invalid types. **(P3)**
- [x] **F027** [studentController.js L28](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L28) · `search fields map` — Move field pattern mapping to studentRepository.buildStudentFilter. Test literal punctuation across five fields. **(P3)**
- [x] **F028** [studentController.js L44](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L44) · `saveStudent` — Split into createStudent and updateStudent, sharing persistStudent. Cover photo-only edits, clearing, duplicate ID and rejected uploads. **(P3)**
- [x] **F029** [studentController.js L80](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/studentController.js#L80) · `discard failure catch` — Move cleanup catch to persistStudent. Test cleanup refusal preserves original failure and no old asset is removed. **(P3)**
- [x] **F035** [studentPhoto.js L8](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/studentPhoto.js#L8) · `matchesImage` — Keep file type/signature helper in upload middleware. Test valid formats, malformed content and empty file. **(P3)**
- [x] **F036** [studentPhoto.js L21](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/studentPhoto.js#L21) · `receiveStudentPhoto` — Retain middleware after authentication. Test size, count, fields and JSON without photo. **(P3)**
- [x] **F037** [studentPhoto.js L22](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/studentPhoto.js#L22) · `Multer completion` — Keep Multer callback local. Verify 413 vs 400 and exactly one next call on success. **(P3)**
- [x] **F043** [Student.js L3](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Student.js#L3) · `isWebUrl` — Keep isWebUrl in schema validation. Test optional, supported schemes, malformed URL and embedded credentials. **(P3)**
- [x] **F044** [Student.js L18](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Student.js#L18) · `aceId.required` — Retain conditional ACE ID requirement. Test new record, incomplete edit and attempt to remove an assigned ID. **(P3)**
- [x] **F045** [Student.js L33](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Student.js#L33) · `isIncomplete getter` — Preserve isIncomplete JSON virtual through mapping. Test true before assignment and false afterwards. **(P3)**
- [x] **F082** [studentPhotos.js L3](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/studentPhotos.js#L3) · `hasCloudinaryConfig` — Move hasCloudinaryConfig to configuration. Test URL precedence and complete vs partial settings. **(P3)**
- [x] **F083** [studentPhotos.js L8](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/studentPhotos.js#L8) · `getCloudinary` — Build a lazy Cloudinary client with injected settings. Verify no configuration is required for text-only edits. **(P3)**
- [x] **F084** [studentPhotos.js L22](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/studentPhotos.js#L22) · `uploadStudentPhoto` — Move uploadStudentPhoto to photos.upload. Check generated ID, folder, allowed types, HTTPS URL and no overwrite. **(P3)**
- [x] **F085** [studentPhotos.js L37](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/studentPhotos.js#L37) · `discardStudentPhoto` — Move discardStudentPhoto to photos.discard. Test only a new rejected asset is eligible for cleanup. **(P3)**

### 4. Authentication and access

- [x] **F015** [authController.js L8](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/authController.js#L8) · `generateToken` — Move signing to tokenProvider.sign. Inject claims and expiry. Test matching claims and no credential in profile. **(P4)**
- [x] **F016** [authController.js L31](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/authController.js#L31) · `login` — Delegate to authService.login → admins.findForLogin, matchesPassword and tokenProvider.sign. Test 400/401/403/200. **(P4)**
- [x] **F017** [authController.js L107](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/authController.js#L107) · `getMe` — Delegate to authService.getProfile → admins.findById and presenter. Test missing account and exact public fields. **(P4)**
- [x] **F030** [authMiddleware.js L8](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/authMiddleware.js#L8) · `protectAdmin` — Extract token parsing and authService.authenticate → tokenProvider.verify and admins.findById. Cover blocked and absent accounts. **(P4)**
- [x] **F031** [authMiddleware.js L58](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/authMiddleware.js#L58) · `requireSuperAdmin` — Use adminAccess.isSuperAdmin in the guard. Test flag, exact role, root email and forbidden actor. **(P4)**
- [x] **F041** [Admin.js L73](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Admin.js#L73) · `comparePassword` — Keep comparePassword in model, expose via repository login record only. Test valid and invalid comparisons. **(P4)**

### 5. Admin management

- [x] **F008** [adminController.js L9](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L9) · `getAdmins` — Delegate to adminService.listAdmins → admins.listManaged. Verify role exclusions, sort fallback, filters and paging. **(P5)**
- [x] **F009** [adminController.js L84](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L84) · `validateAdminPassword` — Extract validators/admin.validateAdminPassword. Test every rule and first error order. **(P5)**
- [x] **F010** [adminController.js L112](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L112) · `createAdmin` — Delegate to adminService.createAdmin → emailExists and create. Test duplicate, safe 201 payload and single hash. **(P5)**
- [x] **F011** [adminController.js L205](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L205) · `getAdminById` — Delegate to adminService.getAdmin → admins.findById. Test malformed, absent and password-free success. **(P5)**
- [x] **F012** [adminController.js L237](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L237) · `updateAdmin` — Delegate to adminService.updateAdmin → prepareEdit and commit. Test omitted fields, changed email, self-block, role and password policy. **(P5)**
- [x] **F013** [adminController.js L343](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L343) · `toggleBlockAdmin` — Delegate to adminService.setBlocked → prepareEdit and commit. Test explicit state, toggle and protected targets. **(P5)**
- [x] **F014** [adminController.js L413](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L413) · `deleteAdmin` — Delegate to adminService.deleteAdmin → findById and deleteById. Test self, protected, missing and successful deletion. **(P5)**
- [x] **F040** [Admin.js L59](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Admin.js#L59) · `pre-save hook` — Retain one password hashing owner in the model after migrating every writer. Verify unrelated saves leave stored values unchanged. **(P5)**

### 6. Contact intake, reads and dates

- [x] **F018** [contactController.js L11](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L11) · `formatSubmission` — Move formatting to presenters/contact. Test fallback history with no mutation and no duplicate entries. **(P6)**
- [x] **F019** [contactController.js L31](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L31) · `submitContactForm` — Delegate to contactService.submitContact → findDuplicate or createSubmission. Test 200 vs 201 and zero Sheets calls. **(P6)**
- [x] **F020** [contactController.js L116](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L116) · `getContactSubmissions` — Delegate to contactService.listContacts → contacts.listPage. Test all filters and same-match count, page, aggregation. **(P6)**
- [x] **F022** [contactController.js L244](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L244) · `getContactSubmissionById` — Delegate to contactService.getContact → contacts.findById. Verify 400, 404 and matching list/detail shape. **(P6)**
- [x] **F038** [validateContact.js L31](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/validateContact.js#L31) · `validateContactForm` — Extract parseContactForm and keep an HTTP wrapper. Test conditional fields, normalization and complete error map. **(P6)**
- [x] **F039** [validateContact.js L101](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/validateContact.js#L101) · `domain lookup` — Move option lookup to canonicalDomain. Test case-insensitive matching and rejection of unknown domains. **(P6)**
- [x] **F092** [submissionDateRange.js L5](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/submissionDateRange.js#L5) · `midnight` — Keep IST day boundary helper pure. Test invalid dates, timezone offsets and missing zone. **(P6)**
- [x] **F093** [submissionDateRange.js L17](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/utils/submissionDateRange.js#L17) · `submissionDateRange` — Return neutral date bounds to the query builder. Verify half-open end, reversed ranges, leap years and one-sided filters. **(P6)**

### 7. Enquiry statistics and lifecycle

- [x] **F021** [contactController.js L199](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L199) · `byStatus reduce` — Extract initialStatusCounts inside summarizeContactStats. Test ten zero-filled keys, category totals and empty pages. **(P7)**
- [x] **F023** [contactController.js L276](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L276) · `updateEnquiryStatus` — Delegate to contactService.updateLifecycle → prepareLifecycleEdit and commitLifecycle. Cover the full transition grid, schedule, notes, override, feedback retention and audit. **(P7)**
- [x] **F042** [ContactSubmission.js L173](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/ContactSubmission.js#L173) · `statusHistory default` — Keep per-document statusHistory default factory. Verify independent arrays, initial system entry and model timestamp. **(P7)**

### 8. Sheets integration

- [x] **F081** [googleSheetService.js L15](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/googleSheetService.js#L15) · `syncToGoogleSheets` — Split syncToGoogleSheets into sheetSyncService, googleSheetsClient and contacts.recordSyncSuccess/Failure. Test failures without retrying a successful append. **(P8)**

### 9. Maintenance commands

- [x] **F047** [cloneToTestDb.js L10](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/cloneToTestDb.js#L10) · `cloneDatabase` — Extract cloneService.planClone and applyClone → maintenanceRepository. Require distinct allowed targets, scoped copy and post-copy validation. **(P9)**
- [x] **F048** [cloneToTestDb.js L68](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/cloneToTestDb.js#L68) · `CLI success` — Move success path to CLI runner. Verify disconnect before zero exit and no work on module import. **(P9)**
- [x] **F049** [cloneToTestDb.js L69](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/cloneToTestDb.js#L69) · `CLI failure` — Move failure path to CLI runner. Test nonzero exit and failure before destructive steps. **(P9)**
- [x] **F050** [importFromGoogleSheet.js L21](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L21) · `parseCSV` — Extract pure CSV parser. Test quotes, embedded commas and line endings. **(P9)**
- [x] **F051** [importFromGoogleSheet.js L74](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L74) · `parseTimestamp` — Extract timestamp parser with injected clock. Preserve source date order and current timezone behavior. **(P9)**
- [x] **F052** [importFromGoogleSheet.js L83](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L83) · `importFromGoogleSheet` — Move import workflow into sheetImportService → CSV adapter, row mapper and contacts.findImportedMatch/createImported. Test repeat counts. **(P9)**
- [x] **F053** [importFromGoogleSheet.js L200](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L200) · `CLI success` — Report inserted/skipped/total after completion. Disconnect once. **(P9)**
- [x] **F054** [importFromGoogleSheet.js L203](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L203) · `CLI failure` — Return sanitized import error with nonzero exit. Test missing fallback and fetch failure. **(P9)**
- [x] **F055** [markCurrentEnquiriesAsBrototype.js L9](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/markCurrentEnquiriesAsBrototype.js#L9) · `markCurrentEnquiriesAsBrototype` — Move categorization to maintenance service and selective bulk repository update. Test mixed categories and repeat execution. **(P9)**
- [x] **F056** [markCurrentEnquiriesAsBrototype.js L49](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/markCurrentEnquiriesAsBrototype.js#L49) · `CLI success` — Preserve final counts and successful CLI teardown. **(P9)**
- [x] **F057** [markCurrentEnquiriesAsBrototype.js L53](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/markCurrentEnquiriesAsBrototype.js#L53) · `CLI failure` — Report failure once and disconnect even after a failed write. **(P9)**
- [x] **F058** [seedAdmin.js L9](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedAdmin.js#L9) · `seedAdmin` — Extract ensureRootAdmin → admins.findByEmail and create or prepareEdit. Test idempotence and existing password preservation. **(P9)**
- [x] **F059** [seedAdmin.js L62](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedAdmin.js#L62) · `CLI success` — Move success log and disconnect to runner. No password output. **(P9)**
- [x] **F060** [seedAdmin.js L66](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedAdmin.js#L66) · `CLI failure` — Map seed failure to process exit code only at CLI boundary. **(P9)**
- [x] **F061** [seedDatabase.js L493](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedDatabase.js#L493) · `seedDatabase` — Split sample setup, clean operation, duplicate checks and counts. Test synthetic data, opt-in cleanup and stable second run. **(P9)**
- [x] **F062** [seedDatabase.js L678](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedDatabase.js#L678) · `CLI success` — Keep clean flag parsing at entry and await all summaries before exit. **(P9)**
- [x] **F063** [seedDatabase.js L681](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedDatabase.js#L681) · `CLI failure` — Ensure failed seeding reports one error, closes resources and cannot continue to subsequent writes. **(P9)**

## Wiring and delivery ledger

- [x] **W01** Capture all 21 HTTP method/path pairs with isolated fixtures. Pin status, exact response field names, messages, headers where relevant, authorization, and database or provider activity. Count the four aliases separately. **(P1)**
- [x] **W02** [authRoutes.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/authRoutes.js) — inject the auth controller and guard. Only GET /me requires authentication. Verify mounted route prefixes and order. **(P4)**
- [x] **W03** [adminRoutes.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/adminRoutes.js) — retain both guards on all six bindings, including PUT edits and the distinct PATCH toggle. Test ordinary admin denial and super-admin access. **(P5)**
- [x] **W04** [contactRoutes.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/contactRoutes.js) — preserve the public multipart form, three protected operations, both mount paths and validation errors. Update obsolete route comments. Test the current lifecycle endpoint only. **(P6)**
- [x] **W05** [apiRoutes.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/routes/apiRoutes.js) — extract studentRoutes.js, split POST and PATCH handlers and keep authorization ahead of file handling. Verify no duplicate mounts, clients cannot write photo URLs directly, and /health stays available. **(P3)**
- [x] **W06** [app.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/app.js) and proposed dependencies.js — construct repositories, clients, services, controllers and routers in one place. No implicit connection or network effect from module imports. Inject test doubles without modifying global environment state. **(P7)**
- [x] **W07** Add a shared Express 4 async wrapper and typed error mapping. Add a repeatable dependency check for model imports and database driver calls in HTTP and service modules. Keep an explicit exception list for connection bootstrap, model declarations and isolated fixtures. **(P9)**
- [x] **W08** [studentApi.test.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/test/studentApi.test.js) — retain the five existing backend checks, including subtests. Migrate tests to injected clients, use real middleware for route coverage and retain independent MongoDB index tests. **(P3)**
- [x] **W09** [package.json](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/package.json) — keep public npm entry points working, separate local test suites from operational commands, and verify a clean install. Change lockfile only for real dependency changes. **(P9)**
- [x] **W10** [README.md](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/README.md) and [.env.example](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/.env.example) — document ownership, settings, isolated testing, explicit maintenance execution, rollback and verification. Do not copy live values, photos or student records. **(P9)**

## Configuration and cleanup ledger

Resolve these in small, labeled commits. First characterize existing behavior, then make any intentional configuration changes with explicit deployment checks. **Remove old literal values from executable paths and examples. Never retain a secret in a comment.** Keep constants that encode a stable product rule, such as the ACE ID range, lifecycle table and upload limits, together with their tests.

- [x] **C01 · JWT configuration** — [authController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/authController.js#L8) and [authMiddleware.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/middleware/authMiddleware.js#L26). Replace duplicate signing and verification fallbacks with one validated JWT_SECRET setting. Require it before serving authenticated traffic. Tests inject their own temporary value. Verify a missing setting gives an actionable startup message with no value. Deploy configuration before enforcing this change. **(P4)**
- [x] **C02 · Root identity** — centralize ADMIN_EMAIL normalization across authentication, administrator management and seeds. Remove hardcoded identity fallbacks after configuration is provisioned. Keep the existing role and flag semantics explicit. Test all policy branches without introducing a new privilege rule. **(P9)**
- [x] **C03 · Seed inputs** — [seedAdmin.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedAdmin.js#L13) and [seedDatabase.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/seedDatabase.js#L499). Replace embedded bootstrap passwords, names, phone numbers and reusable sample credentials with explicitly supplied seed-only settings or disposable generated fixtures. Do not require a seed password just to start the API. Avoid resetting existing accounts. Keep sample seeding out of production. **(P9)**
- [x] **C04 · Password ownership** — [adminController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/adminController.js#L164) and [Admin.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/models/Admin.js#L59). Eliminate repeated rounds parsing and duplicate hashing paths only after all create/update/seed writers have model-hook tests. Retain existing stored values. Document why unchanged passwords bypass hashing. **(P5)**
- [x] **C05 · Environment and database selection** — [db.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/db.js) and [corsOptions.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/config/corsOptions.js). Parse flags, positive integer settings, name and origin lists centrally. Preserve current defaults during extraction. Move deployment addresses out of code, permit local-only development defaults and fail clearly for missing required production configuration. Test the default database selection and explicit override independently. **(P2)**
- [x] **C06 · External URLs** — remove embedded provider destinations from [googleSheetService.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/services/googleSheetService.js#L4) and [importFromGoogleSheet.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/importFromGoogleSheet.js#L14). Use server-side configuration for the web app and CSV source. Document transition from the legacy VITE setting before retiring it. Validate only when invoked. Test absent settings without calling a live provider. **(P8)**
- [x] **C07 · Dead code and misleading comments** — remove the unused Sheets import and commented scheduling block in [contactController.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/controllers/contactController.js#L98). Replace outdated status lists and claims about automatic sync with accurate documentation. Keep optional sync functionality isolated until its future is decided. Verify submission makes zero outbound calls. **(P6)**
- [x] **C08 · Photo settings** — keep provider credentials server-side. Consolidate the URL and separate variable paths. Move the environment-specific asset folder to configuration. Preserve the configured destination and public ID prefix. Verify no Cloudinary client initialization for text-only requests. Document cleanup limits without changing permissions. **(P3)**
- [x] **C09 · Logging and responses** — replace direct logging of request details, emails, phone numbers, provider response text and configured URLs with allowlisted metadata and operation IDs. Check application logs, request logging and returned errors using synthetic markers. Production errors must omit stack traces and internals. **(P2)**
- [x] **C10 · Database copies and bulk updates** — [cloneToTestDb.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/cloneToTestDb.js#L10), seed clean mode and category updates. Require explicit target checks, no work on import, preview and scoped execution. Keep destructive commands inaccessible from the web process. Verify a synthetic failure does not empty the prior target. Never run these jobs as part of the refactor. **(P9)**
- [x] **C11 · Test isolation** — [testAll.js](https://github.com/ACE-Program-Brototype/ace-admin-portal/blob/57f6c9655f52b514a149a386382491c71990bec2/backend/src/scripts/testAll.js#L25). Eliminate fixed-port startup, shared-account cleanup and dependence on real environment credentials. Use generated test users, local disposable databases, port 0 and teardown in finally. Preserve realistic synthetic negative test cases. **(P1)**
- [x] **C12 · Final removal pass** — after all call sites move, remove obsolete controller helpers, unused imports, unused compatibility exports, dead fixtures and stale docs. Confirm consumer references and tests before retiring any command. Do not remove live data, historical fields, existing npm entry points or unrelated frontend assets. **(P9)**

### Comment policy for implementation

Use concise comments when a future change could break an intentional rule. Examples include the following.

```js
// Apply the same filter to totals and stats before paginating rows.
// Preserve selection feedback when the candidate moves to ONBOARDED.
// A timed-out database write may have committed. Keep its uploaded photo.
```

For a deferred change, attach an ID, the reason, and a removal condition. One example is `TODO(C06) Keep the legacy Sheets variable until all deployments supply the server setting.` Remove the comment when the condition is met. Do not leave disabled blocks, private values or comments that merely restate a function name.

### Final acceptance

- All 115 rows have evidence or a retained-with-reason decision. A blocked row stays open.
- All 15 business operations use services. Repository modules own database operations in runtime workflows and maintenance commands. HTTP, provider code and test fixtures keep their defined boundaries.
- The 21 bindings retain their contracts. The 10-status transition matrix and filtered statistics pass. Clean deployments require only documented settings. Report intentional behavior changes separately.
- No live migration, production seed, database clone, automatic Sheet append, credential rotation or provider permission change is part of the refactor.

## Implementation record

The estimates above follow the original planning order. Phase references on individual items show the actual delivery commit. The final app has three runtime repositories, an isolated bulk maintenance repository and a clone repository. The [backend guide](../backend/README.md) lists configuration and command changes.

| Phase | Commit | Main implementation | Evidence |
|---|---|---|---|
| P1 | `dd02eeb` | [Test harness](../backend/test/helpers/api.js) | [HTTP coverage](../backend/test/adminApi.test.js) |
| P2 | `d1ac159` | [Server lifecycle](../backend/src/server.js) | [Runtime](../backend/test/runtime.test.js) |
| P3 | `6e5c18b` | [Students](../backend/src/services/studentService.js) | [Uploads and indexes](../backend/test/studentApi.test.js) |
| P4 | `62ad69e` | [Authentication](../backend/src/services/authService.js) | [Access and tokens](../backend/test/auth.test.js) |
| P5 | `950e0ae` | [Administrators](../backend/src/services/adminService.js) | [Admin operations](../backend/test/adminApi.test.js) |
| P6 | `bb101e5` | [Contact queries](../backend/src/repositories/contactRepository.js) | [Filters and aliases](../backend/test/contactApi.test.js) |
| P7 | `bb3cc44` | [Lifecycle policy](../backend/src/policies/lifecycle.js) | [Transition matrix](../backend/test/lifecycle.test.js) |
| P8 | `825c0e9` | [Sheets](../backend/src/services/sheetSyncService.js) | [Provider and bookkeeping](../backend/test/sheets.test.js) |
| P9 | `20dadc6` | [Maintenance](../backend/src/services/maintenance/) | [Commands](../backend/test/maintenance.test.js), [copy checks](../backend/test/clone.test.js), [boundaries](../backend/test/architecture.test.js) |

**Intentional behavior changes.** Disallowed browser origins return 403, invalid JSON returns 400 and oversized JSON bodies return 413. Unexpected errors, logs and unknown-route messages omit diagnostic details or query strings. Startup requires explicit authentication settings and a working database. Seed and copy commands have new safeguards. No live data migration was required.

### P1 · test: isolate HTTP contracts and database fixtures

F001, F064–F074, W01, C11 use Node's test runner, test/helpers/api.js and the adminApi, contactApi and rosterApi suites. The original student tests passed before replacement of testAll. All 21 HTTP bindings ran against the original controllers. F006–F007 moved to config/env.js and config/db.js with explicit connection settings and propagated errors. database.test.js covers defaults and failure. W08 completes with the photo provider in P3.

### P2 · refactor: isolate server startup, configuration and HTTP errors

F002–F005 use injected origins. F032–F034 use publicError and safe 404 paths. F046 stays in the router. F075–F080 use startServer, stop and handleShutdown. F086–F091 use createLogger with constant events and allowlisted metadata. C05, C09 use validated settings and request IDs. runtime.test.js and database.test.js passed with all HTTP suites (13 tests). Invalid production settings or unavailable databases now prevent listening. Dependency wiring, structural checks and required token settings finish as modules move.

### P3 · refactor: isolate student persistence and Cloudinary uploads

F024–F029 now use validators/student.js, studentController.createStudent/updateStudent, studentService.persistStudent and studentRepository.prepareCreate/prepareUpdate. F035–F037 stay with Multer and F043–F045 stay in the schema to preserve validation, conditional IDs and virtuals. F082–F085 use config/photos.js and providers/studentPhotos.js. W05, W08, C08 use authenticated HTTP tests, a fake uploader and real local MongoDB indexes. All 14 tests passed including rejected and uncertain writes. Configure CLOUDINARY_ASSET_FOLDER to preserve the deployment folder.

### P4 · refactor: share authentication policy and isolate token and account access

F015–F017 use tokenProvider.sign/verify and authService.login/getProfile. F030–F031 use authMiddleware with authenticate and adminAccess. F041 remains on the model behind findForLogin.matchesPassword. W02 and C01 require JWT_SECRET and ADMIN_EMAIL at app construction. auth.test.js and adminApi.test.js verify role variants, claims, expiry, blocked users, removed accounts and denial. All 15 tests passed. Root policy in management and seeds follows in P5 and P9.

### P5 · refactor: move admin workflows to services and hash passwords once

F008–F014, W03 use adminController → createAdminService → adminRepository. Password and list validation live in validators/admin.js. F040 and C04 retain only the model save hook with config/env.passwordRounds. Seed writers already supplied plaintext. adminApi.test.js verifies all six operations, password changes, unchanged hashes on profile edits, visibility, search, conflicts, self-protection and blocking. All 15 tests passed. Seed-only settings are tracked with P9.

### P6 · refactor: isolate contact intake, filtered reads and IST dates

F018–F020, F022 use presenters/contact, contactService and contactRepository.listPage with one shared filter. F038–F039 use parseContactForm and canonicalDomain. F092–F093 retain the IST calculation and now return from/until bounds. W04 and C07 preserve both paths and remove the disabled sync block. All 17 tests passed. The expanded contact suites also verified combined filters, 400/404 detail, duplicate handling and zero automatic provider calls.

### P7 · refactor: isolate enquiry transitions, history and filtered statistics

F021 uses summarizeContactStats and initialStatusCounts. F023 uses contactService.updateLifecycle, policies/lifecycle and prepareLifecycleEdit.commitLifecycle. F042 retains the independent model default. W06 now composes all HTTP dependencies. All 21 tests passed including 100 pairs with both override modes, legacy history read/write, schedule edits, feedback, notes and zero counts.

### P8 · refactor: separate Sheets transport from sync bookkeeping

F081, C06 use googleSheetsClient, sheetSyncService and contactRepository.recordSyncSuccess/Failure. sheets.test.js verifies both form shapes, CSV fallback, failure bookkeeping, attempt counts and one remote call even when recording success fails. URLs come from server settings with legacy web-app variable compatibility. Automatic sync stays off. All 23 tests passed using stubbed network calls.

### P9 · refactor: isolate maintenance commands and verify backend boundaries

- F047–F049 use cloneService.planClone/applyClone, cloneRepository and scripts/runner. The additional clone repository keeps cross-database work outside the application's Mongoose repositories. clone.test.js covers two generated local databases, empty collections, 251 records across batches, indexes, count mismatch, staging failure, cleanup and retry.
- F050–F054 use sheetCsv, googleSheetsClient.fetchCsv and sheetImportService.mapSheetRow/importFromGoogleSheet. Import deduplication matches email, phone and message. F055–F057 use markCurrentEnquiriesAsBrototype and maintenanceRepository.categories/markBrototype. F058–F063 use seedService.ensureRootAdmin, ensureSampleAdmins, seedSubmissions and maintenanceRepository.summarizeSeed. CLI callbacks now share execute and runIfMain. maintenance.test.js covers import safety, success/failure cleanup, CSV parsing, repeats, selective changes and root credential preservation.
- C02, C03, C10, C12 remove embedded identities, reusable seed credentials, provider destinations, obsolete scripts and imports. Sample seeding uses synthetic data. Bulk changes and copies require confirmation. Copies use selected collections and synthetic identities. See backend/README.md for settings, allowed targets and per-collection rollback limits.
- W07, W09, W10 use asyncHandler, publicError, persistenceError, architecture.test.js, the original npm command names, updated setup instructions and environment template. A fresh npm ci run passed all 34 tests. The backend also passed the ESLint recommended rules. Frontend tests (6) and build passed. Frontend lint had one existing AuthContext warning. Chrome exercised login, dashboard navigation, admin listing, enquiry list/detail and student create, edit and reload against a disposable local API. No live third-party requests or operational database changes were made.
