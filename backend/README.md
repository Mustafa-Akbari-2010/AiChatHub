# Backend Setup

## Run

1. Copy `.env.example` to `.env`
2. Set valid PostgreSQL credentials
3. Run:

```bash
npm install
npm run dev
```

## Health Checks

- `GET /health`
- `GET /db-health`

## Auth

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/verify-email?token=...`
- `POST /auth/verify-email-code`
- `POST /auth/resend-verification`
- `GET /auth/me`
- `POST /auth/change-password`

## Chat Sessions (Per User)

- `GET /chat/sessions`
- `POST /chat/sessions`
- `GET /chat/sessions/:sessionId`
- `POST /chat/sessions/:sessionId/messages`
- `DELETE /chat/sessions/:sessionId`

## Notes

- `JWT_SECRET` must be strong in production.
- Run `database/database.sql` before using CRUD endpoints.
- `register` creates a verification token and sends email via Nodemailer.
- verification email includes both link and 6-digit code.
- Login is blocked until `is_verified = true`.
- If SMTP is not configured, verification link is logged in server console.
- You can disable login temporarily via `LOGIN_ENABLED=false`.
- If `FRONTEND_URL` is set, email verification opens a frontend page (`/verify-email`).
