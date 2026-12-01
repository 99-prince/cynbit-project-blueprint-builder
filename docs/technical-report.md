# Technical Report - Cynbit Project Blueprint Builder

## 1. Introduction

This project provides an independent project-discovery and inquiry experience that replaces an informal project conversation with a structured requirements blueprint.

## 2. Existing workflow and limitations

The original implementation was a static HTML/CSS/JavaScript prototype. It supported a wizard and browser print/PDF output, but successful submissions were stored only in localStorage and were not accessible to an administrator.

## 3. Problem identification

The assessment project required permanent inquiry storage, server-side validation, protected administration, and deployable configuration. The static prototype did not provide these capabilities.

## 4. Proposed solution

The solution preserves the existing UI and adds an Express API, Prisma/PostgreSQL persistence, authenticated administration endpoints, and static deployment configuration.

## 5. Objectives

- Preserve the existing frontend design and wizard.
- Persist inquiries permanently.
- Prevent duplicate submissions.
- Validate requests on both frontend and backend.
- Protect administration with bcrypt and JWT cookies.
- Support deployment to static and Node/PostgreSQL hosts.

## 6. Key features

Completed features include the existing responsive wizard, conditional category questions, review and print/PDF generation, draft localStorage persistence, PostgreSQL inquiry storage, duplicate prevention, and protected admin API routes.

## 7. Technology stack

HTML/CSS/JavaScript keeps the existing frontend deployable without unnecessary framework migration. Express provides a small API, Prisma provides type-safe PostgreSQL access and migrations, and PostgreSQL provides durable storage.

## 8. Architecture

The browser calls the Express REST API. The API validates data, creates unique references, and uses Prisma to access PostgreSQL. An administrator authenticates through bcrypt and receives an HTTP-only JWT cookie.

## 9. Frontend implementation

The frontend remains in `blueprint-builder.html`. It uses hash routing, progressive wizard state, responsive CSS, local draft storage, print styles, and an API submission call. `window.CYNBIT_API_BASE` may be configured for deployment.

## 10. Backend implementation

Express routes are implemented in `backend/src/app.js`. Security middleware includes Helmet, CORS, JSON limits, cookie parsing, rate limiting, and HTTP-only authentication cookies.

## 11. Database design

The `Inquiry` model stores customer and project fields, JSON requirements, status, timestamps, a unique reference, and a submission hash. `AdminUser` stores a normalized email and bcrypt password hash.

## 12. API documentation

See `README.md` for routes and authentication. The health route checks database connectivity. Submission responses contain only a reference and generated ID; error responses use HTTP status codes and field messages.

## 13. Security implementation

Passwords are hashed with bcrypt cost 12. Admin sessions use signed JWTs stored in HTTP-only cookies. CORS is allowlisted. Helmet adds security headers, express-rate-limit limits submissions, and Prisma parameterizes database queries.

## 14. Testing methodology and actual results

Executed results:

- PASS: static frontend JavaScript syntax parsing.
- PASS: `npm run build` static output generation.
- PASS: Prisma Client generation.
- PASS: `prisma validate`.
- PASS: 4 Node/Supertest API unit tests.
- PASS: frontend HTML and admin HTML routes returned HTTP 200 from the local static server.
- FAIL: backend startup with placeholder PostgreSQL credentials returned Prisma `P1000` authentication failure.
- NOT TESTED: live PostgreSQL migrations and persistence.
- NOT TESTED: browser wizard execution and PDF print dialog.
- NOT TESTED: real bcrypt login, JWT sessions, admin CRUD, and status updates.
- NOT TESTED: production deployment.

## 15. Deployment architecture

The static frontend can be hosted on Vercel or another static host. Express can run on Render with PostgreSQL. Deployments set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, and `NODE_ENV=production`.

## 16. Limitations

The environment did not include a configured PostgreSQL service or credentials. Live database and browser automation may therefore remain unverified until credentials are supplied. No production Cynbit integration is claimed.

## 17. Future improvements

Future work may include a dedicated admin dashboard UI, email notifications, file attachments, audit logs, Redis-backed rate limiting, automated browser testing, and integration with authorized Cynbit systems.

## 18. Conclusion

The implementation preserves the original frontend while adding a persistent backend foundation and deployment documentation. Live database, authentication, and browser behavior require environment-specific execution before final submission.
