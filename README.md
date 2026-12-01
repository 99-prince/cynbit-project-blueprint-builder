# Cynbit Project Blueprint Builder

An independent project-discovery and inquiry prototype. It preserves an existing static frontend and adds a PostgreSQL-backed Express API for permanent inquiries and protected administration.

**This project is not officially integrated with or endorsed by Cynbit.**

## Features

- Responsive project blueprint wizard
- Category-dependent requirement questions
- Client and server-side validation
- Draft persistence in localStorage
- Printable PDF-ready blueprint
- Permanent PostgreSQL inquiry storage
- Unique inquiry reference IDs
- Duplicate submission prevention
- JWT cookie-based admin authentication
- Paginated, searchable admin inquiry API

## Stack

- HTML/CSS/JavaScript frontend
- Express.js
- PostgreSQL
- Prisma
- JWT and bcrypt
- Helmet, CORS, and express-rate-limit

## Local setup

Requirements: Node.js 20+, PostgreSQL 14+.

```powershell
npm install
npm --prefix backend install
copy backend\.env.example backend\.env
```

Configure `backend/.env`, start PostgreSQL, then:

```powershell
cd backend
npx prisma migrate dev
npx prisma db seed
npm run dev
```

Serve the frontend from the workspace root:

```powershell
python -m http.server 4173
```

Open `http://127.0.0.1:4173/blueprint-builder.html`.

Set `window.CYNBIT_API_BASE` or add `CYNBIT_API_BASE` to the HTML host configuration to select the API origin. It defaults to `http://localhost:4000` in development.

## API

| Method | Route | Authentication |
|---|---|---|
| GET | `/api/health` | No |
| POST | `/api/inquiries` | No |
| POST | `/api/admin/login` | No |
| POST | `/api/admin/logout` | No |
| GET | `/api/admin/me` | Admin cookie |
| GET | `/api/admin/inquiries?page=1&pageSize=20&search=&status=NEW` | Admin cookie |
| PATCH | `/api/admin/inquiries/:id/status` | Admin cookie |

## Deployment

- Deploy `backend/` to Render or another Node/PostgreSQL host.
- Set `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `NODE_ENV=production`, and `PORT`.
- Run `npx prisma migrate deploy` after each deployment.
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then run `npm run db:seed` once.
- Deploy the workspace root or `blueprint-builder.html` to Vercel as a static site.
- Set the frontend API origin before submission by configuring `window.CYNBIT_API_BASE`.

## Testing

```powershell
npm --prefix backend test
npm --prefix backend run db:validate
npm --prefix backend run build
```

## Known limitations

- Admin dashboard is available at `/admin.html` and requires seeded admin credentials.
- PDF output depends on the browser print dialog and local print-to-PDF support.
- Real API credentials and production PostgreSQL must be supplied manually.
