# CivicTrack

A real-world community issue reporting
and management platform.

## Project Status

Under Development.

## Email Verification

New user registrations require a phone number as profile information, but
account verification uses email only. After registering, open **Verify your
email** and request the six-digit code sent to the registered address. Email
verification is required before sign-in or access to protected APIs; authorized
accounts must also be approved before they become active.

Configure these values in `backend/.env` (do not commit credentials):

```env
OTP_SECRET=generate-at-least-32-random-characters
OTP_DEV_MODE=false

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=CivicTrack <no-reply@example.com>
```

Generate a private OTP secret with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

In normal mode, missing SMTP or `OTP_SECRET` configuration causes delivery to
fail closed and the account remains unverified. For local testing without
SMTP, set `NODE_ENV=development` and `OTP_DEV_MODE=true` with a valid
`OTP_SECRET`; the code is printed to the backend terminal and is never included
in the API response. The backend refuses to start with development OTP mode
enabled outside development, including when `NODE_ENV=production`.

The backend loads `backend/.env` regardless of the directory used to launch
the server. In production, configure these variables in the backend runtime
environment and keep `OTP_DEV_MODE` unset or set to `false`.

OTP codes are stored as keyed hashes, expire after 10 minutes, allow at most
five verification attempts, and can be resent once per minute (up to five
requests in 24 hours). Codes are never returned by the API. Use Postman with
JSON request bodies:

1. Register with `POST /api/auth/register`, including `name`, `email`, `phone`,
   `password`, and optional role-specific fields.
2. Send the first code with `POST /api/auth/verification/send` and body
   `{ "email": "resident@example.com" }`.
3. Resend after the cooldown with `POST /api/auth/verification/resend` and the
   same email body.
4. Verify with `POST /api/auth/verification/verify` and body
   `{ "email": "resident@example.com", "code": "123456" }`, using the code
   received by email (or the backend terminal in local development mode).
5. Sign in with `POST /api/auth/login` using the registered email and
   password. The response includes the existing JWT and account role.

`GET /api/auth/me` and `PUT /api/auth/profile` remain authenticated profile
endpoints. The phone number remains part of registration/profile data and is
not used for OTP delivery or verification.

Phone numbers are required but intentionally not unique during testing; email
addresses remain unique. Existing MongoDB databases may still have the former
unique `phone_1` index. After setting `MONGO_URI`, run this once before starting
the updated backend:

```sh
cd backend
npm run migrate:phone-index
```

The migration replaces the unique phone index with a non-unique sparse index.

Issue reports no longer accept or use geographic coordinates. To remove
latitude/longitude fields from existing issue records, back up the database and
run this migration once:

```sh
cd backend
npm run migrate:remove-issue-coordinates
```

To insert or re-run the supplied Malappuram local bodies and their individual
ward records, run the idempotent seed script with `MONGO_URI` configured:

```sh
cd backend
node src/scripts/seedMalappuramLocalBodies.js
```

The script preserves local-body IDs, applies the configured `wardCount`, and
upserts `Ward 1` through `Ward N` as Area records keyed by
`(localBodyId, wardNumber)`. Re-running it does not duplicate wards. If a
configured count decreases, excess wards are deactivated rather than deleted;
increasing it later reactivates or creates the needed numbered records. The
unique index on `(localBodyId, wardNumber)` prevents duplicate ward numbers.
No Assembly Constituency relationships are generated. Existing constituency
records and legacy Area links are retained, but admin location management and
resident issue reporting use District → Local Body → Ward / Area.

Admins can also create a Local Body with its district, state, type, and ward
count in Configuration; its wards are synchronized automatically. Ward records
inherit district/state from their parent Local Body. New issue reports save
the selected `localBodyId` and `areaId`.

## Departments, Categories, and Issue Routing

A Department is the responsible authority; a Category is a reportable issue
type. Categories reference one department through `departmentId`, and a
department can have multiple categories. The existing admin configuration
page supports creating a department first, then linking each category to it.
To safely seed the example departments and categories with the supplied
category-specific starter SLAs, run:

```sh
cd backend
npm run seed:departments
```

The seed is repeatable, preserves existing records and SLAs, and aborts rather
than reassigning a category already linked to a different department. New
starter categories use days: Road Damage 10, Pothole 5, Streetlight 14, Water
Leakage 3, Water Supply 2, Garbage 3, and Waste Collection 7. These values can
be edited in admin configuration.

When an issue is submitted, its category supplies the department. CivicTrack
looks for an active authorized person with a matching responsibility and
jurisdiction, preferring ward, then local body. Existing constituency-level
responsibilities can still match only when a selected legacy Area already has
that constituency mapping. If no single responsible person matches, the issue
is still accepted but remains unassigned and the response says so. A matching
person receives an issue-routed notification and an automatic
`IssueAssignment` record. Resident issue filtering continues to use
`categoryId`.