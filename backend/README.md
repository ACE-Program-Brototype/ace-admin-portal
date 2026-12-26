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
    │   └── seedAdmin.js         # Initial admin user seeder
    ├── services/
    │   └── googleSheetService.js # Background Google Sheets Web App dispatcher
    ├── utils/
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

## ACE student profiles

Existing students may have no ACE ID yet. The model reports `isIncomplete` until
an admin supplies an ACE ID. New students require an ID from `ACE100` through
`ACE999`. Use the MongoDB document ID for edits.

`npm run test:students` uses a temporary collection on local MongoDB at
`127.0.0.1:27017` and simulates Cloudinary uploads.

## Project creation and images

Project routes accept `Authorization: Bearer <jwt>` or the student login cookie
and verify tokens with `JWT_SECRET`. Project routes require the `student` role.
To generate a student token for local testing, run
`npm run --silent student:token -- <studentMongoId>` from `backend`.

`POST /api/projects` accepts `multipart/form-data` and requires a project
`name`, a `description` of at least 6 characters, and one `coverImage` file.
The server uploads the cover and saves its Cloudinary URL and public ID.
The server sets `studentId` from the authenticated student's MongoDB `_id`.
Students can list, view, and delete their own projects.

Optional fields include `status` (`IN_PROGRESS`, `COMPLETED`, or `ARCHIVED`),
`github`, `liveLink`, and `explanationLink`. Multipart requests can include up
to five files under the repeated `screenshots` field. Uploaded images must be
JPEG, PNG, or WebP and no larger than 5 MiB each.

Project uploads use the Cloudinary credentials above. Set
`CLOUDINARY_PROJECT_ASSET_FOLDER` to override the default `ACE-project-images`
folder.

If the database already has projects stored with `aceId`, run
`node src/scripts/migrateProjectStudentIds.js` from `backend` before serving
project traffic with this version. The script converts projects whose ACE IDs
match a student and reports any projects that need manual review.

## Run Locally

```bash
npm run dev
```

Server listens on `http://localhost:5001`.
