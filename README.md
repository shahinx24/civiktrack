# CivicTrack

A real-world community issue reporting
and management platform.

## Project Status

Under Development.

## Email and Phone Verification

New user registrations require a phone number and create an unverified account.
The user must verify both the registered email address and phone number before
sign-in or access to protected APIs. After registering, open **Verify Email &
Phone**, enter the same email and phone, and request a code. The same six-digit
code is sent to both contacts and entered once on the verification page. A
legacy account without a stored phone number can provide one on the
verification page. Existing user accounts also need to complete verification
once before signing in or using protected APIs.

Verification delivery uses SMTP for email and Twilio Programmable Messaging
for SMS. Configure these values in `backend/.env` (do not commit credentials):

```env
OTP_SECRET=generate-at-least-32-random-characters
OTP_DEFAULT_COUNTRY_CODE=+91
OTP_DEV_MODE=false

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
SMTP_FROM=CivicTrack <no-reply@example.com>

TWILIO_ACCOUNT_SID=your-account-sid
TWILIO_AUTH_TOKEN=your-auth-token
TWILIO_FROM_NUMBER=+1YOUR_TWILIO_NUMBER
```

Generate a private OTP secret with:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Ten-digit phone numbers are sent with `OTP_DEFAULT_COUNTRY_CODE`; numbers
already beginning with `+` are treated as E.164. Use a valid Twilio sender and
ensure the Twilio account is permitted to message the destination numbers.
In normal mode, missing SMTP, Twilio, or `OTP_SECRET` configuration causes
delivery to fail closed and the account remains unverified. For local testing
without SMTP or Twilio, set `NODE_ENV=development` and `OTP_DEV_MODE=true` with
a valid `OTP_SECRET`; the code is printed to the backend terminal and is never
included in the API response. Development mode skips both external delivery
channels, and the backend refuses to start with it enabled outside development,
including when `NODE_ENV=production`.

The backend loads `backend/.env` regardless of the directory used to launch
the server. In production, configure these variables in the backend runtime
environment and keep `OTP_DEV_MODE` unset or set to `false`.

OTP codes are stored as keyed hashes, expire after 10 minutes, allow at most
five verification attempts, and can be resent once per minute (up to five
requests in 24 hours). Codes are never returned by the API. Endpoints are:

- `POST /api/auth/verification/send` with `{ "email": "...", "phone": "..." }`
- `POST /api/auth/verification/verify` with `{ "email": "...", "phone": "...", "code": "123456" }`
- `GET /api/auth/me` and `PUT /api/auth/profile` remain authenticated profile
  endpoints; changing a phone number requires phone re-verification.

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

To insert or re-run the supplied Malappuram local-body ward counts, run the
idempotent seed script with `MONGO_URI` configured:

```sh
cd backend
node src/scripts/seedMalappuramLocalBodies.js
```

The script preserves existing local-body IDs and relationships, aborts before
record updates if an existing type or ward count conflicts, and leaves
unprovided local-body codes and constituency mappings unset.