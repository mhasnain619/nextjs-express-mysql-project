# Test CRUD App — Next.js + Express.js + MySQL

A small, fully working test application to prove the stack:

- **Frontend:** Next.js (App Router) on http://localhost:3000
- **Backend:** Express.js REST API on http://localhost:4000
- **Database:** MySQL 8 (one table: `tasks`)

You can add, list, edit and delete tasks from the page. The frontend calls the
Express API, and the API reads/writes MySQL using parameterized queries only.

## Project structure

```
test-crud-app/
├── docker-compose.yml      # MySQL 8 for local development
├── database/
│   └── schema.sql          # tasks table (backend also auto-creates it)
├── backend/
│   ├── package.json
│   ├── .env.example        # copy to .env
│   └── src/index.js        # Express API with full CRUD
└── frontend/
    ├── package.json
    ├── .env.local.example  # copy to .env.local if needed
    └── app/
        ├── layout.js
        ├── page.js         # task list + add/edit/delete UI
        └── globals.css
```

## How to run

You need Node.js 18+ and Docker (for MySQL), or your own MySQL 8 server.

### 1. Start MySQL

```bash
docker compose up -d
```

This creates database `test_crud`, user `crud_user` / `crud_password`,
listening on port 3306. (If you use your own MySQL instead, create that
database and user, or change the values in `backend/.env`.)

### 2. Start the backend (terminal 1)

```bash
cd backend
cp .env.example .env
npm install
npm start
```

API runs on http://localhost:4000 — check http://localhost:4000/api/health

### 3. Start the frontend (terminal 2)

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000 and add / edit / delete tasks.

For a production build of the frontend: `npm run build` then `npm start`.

## API endpoints

| Method | Endpoint         | What it does          |
| ------ | ---------------- | --------------------- |
| GET    | `/api/health`    | API + database check  |
| POST   | `/api/tasks`     | Create a task         |
| GET    | `/api/tasks`     | List all tasks        |
| GET    | `/api/tasks/:id` | Get one task          |
| PUT    | `/api/tasks/:id` | Update a task         |
| DELETE | `/api/tasks/:id` | Delete a task         |

Example create:

```bash
curl -X POST http://localhost:4000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"First task","description":"Hello MySQL","status":"pending"}'
```

## Environment variables

Backend (`backend/.env`): `PORT`, `FRONTEND_ORIGIN`, `DB_HOST`, `DB_PORT`,
`DB_USER`, `DB_PASSWORD`, `DB_NAME`.

Frontend (`frontend/.env.local`, optional): `NEXT_PUBLIC_API_URL`
(defaults to `http://localhost:4000`).

## Security notes (basics already in place)

- Parameterized SQL queries only (no string-built SQL) — SQL injection safe
- Server-side input validation with JSON error responses
- CORS limited to the frontend origin (`FRONTEND_ORIGIN`)
- Secrets in `.env`, which is git-ignored — never commit your real `.env`
