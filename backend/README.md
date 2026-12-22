# Ace Community Backend

This Node.js and Express service stores contact submissions in MongoDB and lets
authenticated administrators manage enquiries, lifecycle stages and call outcomes.

---

## Architecture & Workflow

```
Frontend (POST /api/contact)
         │
         ▼
[Express Server] ──(1. Store Document)──> [MongoDB Database: "ace"]
         │
         ├───────(2. Immediate 201 Response)──> Frontend (Success)
         │
         ▼
[Background Worker] ──(3. Async Forward)──> [Google Sheets Web App]
         │
         └───────(4. Update Document: "synced")──> [MongoDB Database: "ace"]
```

---

## Directory Structure

```
ace-backend/
├── .env                  # Environment config (Port 5001, Mongo URI, Sheet URL)
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── src/
    ├── config/
    │   └── db.js         # MongoDB connection targeting database "ace"
    ├── controllers/
    │   ├── authController.js    # Admin JWT authentication
    │   └── contactController.js # Accepts data, saves to DB & triggers background sync
    ├── middleware/
    │   ├── authMiddleware.js    # JWT bearer authentication middleware
    │   ├── errorHandler.js      # Global error logging & formatting
    │   └── notFound.js          # 404 handler
    ├── models/
    │   ├── Admin.js             # Mongoose model for Admin user
    │   └── ContactSubmission.js # Mongoose model for contact submissions
    ├── routes/
    │   ├── apiRoutes.js         # API root routing
    │   ├── authRoutes.js        # POST /api/auth/login, GET /api/auth/me
    │   └── contactRoutes.js     # Public submissions and protected enquiry endpoints
    ├── scripts/
    │   ├── backfillEnquiryCallStatus.js # Set the default for legacy enquiries
    │   └── seedAdmin.js         # Initial admin user seeder
    ├── services/
    │   └── googleSheetService.js # Background Google Sheets Web App dispatcher
    ├── utils/
    │   ├── callStatus.js        # Call status values and API labels
    │   └── logger.js            # Structured, colorized logger
    ├── app.js                   # Express application setup (CORS, Helmet, JSON/FormData)
    └── server.js                # Server entry point
```

---

## Endpoint Specification

### `POST /api/auth/login`
Admin JWT authentication endpoint. Accepts `application/json`.

#### Payload:
```json
{
  "email": "admin@ace.com",
  "password": "Admin@12345"
}
```

#### Success Response (`200 OK`):
```json
{
  "success": true,
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "data": {
    "id": "6aec98953de5fe3fd56bcf3a",
    "email": "admin@ace.com",
    "name": "ACE Administrator",
    "role": "admin"
  }
}
```

### `GET /api/auth/me`
Protected admin profile endpoint. Requires `Authorization: Bearer <token>` header.

---

### `POST /api/contact`
Accepts `application/json` or `multipart/form-data` (`FormData`).

#### Payload for Brototype Student (`isBrototypeStudent: "yes"`):
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "phone": "9876543210",
  "isBrototypeStudent": "yes",
  "batchNumber": "BCE319",
  "counsellorName": "Jane Smith",
  "message": "I would like to inquire about the program."
}
```

#### Payload for Non-Brototype Student (`isBrototypeStudent: "no"`):
```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "phone": "9876543210",
  "isBrototypeStudent": "no",
  "message": "I want to know more about ACE community."
}
```

#### Success Response (`201 Created`):
```json
{
  "success": true,
  "message": "Contact form submitted successfully",
  "data": {
    "id": "6ace147f0c2ef6d122d8a61b",
    "name": "John Doe",
    "email": "john@example.com",
    "isBrototypeStudent": "yes",
    "createdAt": "2026-10-13T11:22:39.696Z"
  }
}
```

---

### `GET /api/contact`
Protected endpoint for authenticated admin. Lists submitted contact forms with pagination, status filtering, and search.

- **Headers**: `Authorization: Bearer <token>`
- **Query Parameters**:
  - `page`: Page number (default: 1)
  - `limit`: Items per page (default: 20, max: 100)
  - `status`: Filter by sheet sync status (`pending`, `synced`, `failed`)
  - `lifecycleStatus`: Filter by enquiry stage, such as `ENQUIRED`
  - `startDate` and `endDate`: Inclusive submission dates in IST (UTC+05:30). Either can be omitted. Use `YYYY-MM-DD`, e.g. `?startDate=2026-12-01&endDate=2026-12-31`. ISO timestamps select the corresponding IST day. Invalid or reversed ranges return HTTP 400.
  - `callStatus`: Filter by the latest call outcome using a label or database value below. Omit or use `all` to include every outcome.
  - `isBrototypeStudent`: Filter by student status (`yes`, `no`)
  - `search`: Keyword search over name, email, phone, batchNumber
  - `sort`: Sort expression (default: `-createdAt`)

#### Success Response (`200 OK`):
```json
{
  "success": true,
  "count": 1,
  "total": 1,
  "page": 1,
  "pages": 1,
  "data": [
    {
      "_id": "6ace147f0c2ef6d122d8a61b",
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "9876543210",
      "isBrototypeStudent": "yes",
      "batchNumber": "BCE319",
      "counsellorName": "Jane Smith",
      "status": "ENQUIRED",
      "callStatus": "Not Connect",
      "message": "I would like to inquire about the program.",
      "sheetSyncStatus": "synced",
      "sheetSyncedAt": "2026-10-13T11:22:40.120Z",
      "sheetSyncAttempts": 1,
      "createdAt": "2026-10-13T11:22:39.696Z"
    }
  ]
}
```

### `GET /api/contact/:id`
Protected endpoint for authenticated admin. Retrieves a single submission by its MongoDB ID. Requires `Authorization: Bearer <token>`.

### `PATCH /api/contact/:id/call-status`

Active admins and super admins can set the latest call outcome at any lifecycle
stage. Repeating the same selection succeeds. Changing the outcome leaves the
lifecycle, its history, scheduling and feedback untouched. No call history is kept.

| API response and dropdown value | MongoDB value |
| --- | --- |
| `Connect` | `CONNECTED` |
| `Not Connect` | `NOT_CONNECTED` |
| `Follow up Required` | `FOLLOW_UP_REQUIRED` |

PATCH and list filters accept either column, ignoring case and surrounding
whitespace. The list, detail and both status PATCH responses always use the
dropdown labels. New submissions, imports and seeds default to `Not Connect`.
Public submissions cannot set this field.

```http
PATCH /api/contact/6ace147f0c2ef6d122d8a61b/call-status
Authorization: Bearer <admin_token>
Content-Type: application/json

{"callStatus":"Follow up Required"}
```

The server returns HTTP 200 with the updated enquiry in `data`. An abbreviated
response follows.

```json
{
  "success": true,
  "message": "Call status updated successfully",
  "data": {
    "_id": "6ace147f0c2ef6d122d8a61b",
    "status": "ENQUIRED",
    "callStatus": "Follow up Required"
  }
}
```

Invalid IDs, invalid outcomes and unsupported call status filters return 400. Missing or
invalid authentication returns 401, blocked admins receive 403, and a valid
ID with no matching enquiry returns 404.

To verify the saved outcome, fetch the same enquiry by ID or combine the filter
with search and pagination. The existing `/api/contact-form` alias also works.

```http
GET /api/contact?callStatus=Follow%20up%20Required&lifecycleStatus=ENQUIRED
GET /api/contact?callStatus=NOT_CONNECTED&search=John&page=1&limit=20
```

**Frontend integration.** The dropdown in PR #14 holds selections in local
state. Connect its `onCallStatusChange(submission, callStatus)` callback to this
PATCH endpoint using `submission._id`. Refresh the cached enquiry from the
response and clear the local override. On failure, restore the saved value and
show the error.

## Backfill existing enquiries

Deploy the backend first. Until migration, list and detail responses treat
missing and null values as `Not Connect`, including when filtering.

1. From `backend/`, confirm the target MongoDB host in `MONGODB_URI` and take
   a backup. The connection always selects the `ace` database.
2. Run `npm run migrate:call-status -- --dry-run` and verify the host and
   counts. The preview makes no writes.
3. Run `npm run migrate:call-status` to fill only missing and null values in
   `contactsubmissions` with `NOT_CONNECTED`. The script preserves timestamps
   and existing outcomes. It does not run on server startup.
4. Confirm `remaining` is zero and review any `invalid` values separately.
   Running the command again is safe. With no new legacy records it reports
   zero modifications.

Run `npm test` against an isolated MongoDB instance. The suite seeds an admin
and removes test fixtures. Changing the database name in the URI alone does
not isolate this service.

---

## Student photo uploads

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET`
in the ignored `backend/.env` and restart the API. A configured `CLOUDINARY_URL` takes precedence.
For dynamic folders, set `CLOUDINARY_ASSET_FOLDER` to the Media Library folder
(default `ACE-students-images`). Grant the application key Contributor access to
that folder. The public ID prefix `ace/students/` is independent of the folder.
Contributor access does not allow deletion. If a database write is rejected,
an administrator may need to remove the unused upload.
Authenticated admins can send one optional `photo` file with the student fields
as multipart form data to `POST /api/students` or `PATCH /api/students/:id`.
Multer buffers up to 5 MiB of JPEG, PNG or WebP in memory. The API saves
Cloudinary's HTTPS URL and public ID in MongoDB. Omitting the file keeps the
existing image. Replacing it leaves the previous Cloudinary asset intact.
Text-only requests also accept JSON. Clients cannot set photo URLs directly.

## Import ACE students

Run these commands from `backend/`. The import uses `MONGODB_URI` and writes
only to `ace.students`. Its [11 source profiles](https://github.com/ACE-Program-Brototype/ace-web/blob/ffda21166b3aaa065103a06e7eabea672feca6dc/src/constants/studentsDatas.js)
are frozen in `src/scripts/aceWebStudents.json`. The original WebP files
come from the same revision. Neither command runs on server startup.

1. Run `npm run import:students -- --dry-run` to validate pending profiles and
   compare each photo with its SHA-256 digest. The preview makes no writes.
2. Run `npm run import:students`. Expect `distinct` to be 11. The importer
   inserts each source key once, including the original photo URL. Repeating
   this step should report zero inserts and leave all edits intact.
3. Configure the intended Cloudinary account as described above.
   Run `npm run migrate:student-photos -- --dry-run` to count unchanged source
   photos and verify their contents without uploading.
4. Run `npm run migrate:student-photos`. This uses stable public IDs under
   `ace/students/` with overwrite disabled. It verifies the delivered bytes
   before saving the HTTPS URL and public ID. If interrupted, rerun the command.
   It skips photos already migrated, replaced or removed by an admin.

Imported records omit ACE ID and email. The model reports `isIncomplete` until
an admin supplies an ACE ID. New students require an ID from `ACE100` through
`ACE999`. Keep `sourceKey` internal and use the MongoDB document ID for edits.

`npm run test:students` uses a temporary collection on local MongoDB at
`127.0.0.1:27017` and simulates Cloudinary uploads.

## Run Locally

```bash
npm run dev
```
Server listens on `http://localhost:5001`.
