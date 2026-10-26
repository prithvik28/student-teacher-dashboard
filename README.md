# Student–Teacher Dashboard

A full-stack MERN web application aligned with **SDG 4 – Quality Education**. Teachers record subject-wise and topic-wise marks. Students see their own performance, trends and assignments, and can ask an AI doubt assistant (OpenAI, via the backend only).

> **Status: Milestone 2 (layout + login screen UI).** Pages, menus and the login form exist, but **sign-in is not connected yet** (Milestone 3) and no marks or assignments exist yet. See `docs/phase-0-plan.md` and `docs/wireframes.md`.
> Uses **synthetic data only**. No real student records.

## Team
| Member | Role / areas | Contributions |
|---|---|---|
| Member 1 | _to fill_ | |
| Member 2 | _to fill_ | |
| Member 3 | _to fill_ | |

## Tech stack
- **MongoDB + Mongoose**: database and data models
- **Express 5**: REST API
- **React 19 + Vite 8**: frontend
- **Node.js 22.12+**: runtime
- **Vitest, Supertest, mongodb-memory-server, React Testing Library**: tests
- React Router: page addresses (routes)
- Planned: Recharts (charts), zod (validation), OpenAI API (AI assistant)

## Project structure
```
student-teacher-dashboard/
  client/          React app (Vite)
    src/api/       functions that call the backend
    src/components/ui/  reusable pieces (Button, TextField, Card, Alert, EmptyState)
    src/layouts/   AppShell (top bar + side menu)
    src/pages/     one file per screen (auth/, student/, teacher/)
    src/config/    navigation menus per role
    src/utils/     validation helpers
  server/          Express API
    src/config/    env settings + database connection
    src/routes/    URL -> controller mapping
    src/controllers/
    src/middleware/ error handling (auth/permissions later)
    tests/
  docs/            planning and design documents
```

## Setup on Windows (PowerShell)

### 1. Check Node.js
```powershell
node -v   # must be v22.12.0 or newer (or v20.19+)
npm -v
```
If Node is missing or old, install the **LTS** version from https://nodejs.org and reopen PowerShell.

### 2. Install dependencies (from the project root)
```powershell
cd student-teacher-dashboard
npm install
```
This installs packages for both `server` and `client` (npm workspaces).

### 3. Get a MongoDB database (choose one)
- **Local:** install *MongoDB Community Server* and leave it running as a Windows service. Address: `mongodb://127.0.0.1:27017`.
- **MongoDB Atlas (cloud):** create a free cluster, create a database user, allow your IP, and copy the connection string.

### 4. Create your environment file
```powershell
Copy-Item server\.env.example server\.env
notepad server\.env
```
Set `MONGODB_URI`. **Never commit `.env`** (it is already in `.gitignore`).

### 5. Run in development
```powershell
npm run dev
```
- Backend: http://localhost:5000/api/health
- Frontend: http://localhost:5173 (login page). Developer preview links there open the Student and Teacher layouts and the System status page.

If MongoDB isn't reachable, the page shows **Database: disconnected** and the API returns HTTP 503. That's the expected, honest behaviour.

### 6. Run tests and build
```powershell
npm test        # server + client tests
npm run build   # production build of the React app -> client/dist
```
The first `npm test` downloads a temporary MongoDB binary (~100 MB) for the tests. Later runs reuse it.

## API (so far)
| Method | Path | Auth | Response |
|---|---|---|---|
| GET | `/api/health` | none | `200 {success:true, data:{server:"running", database:"connected", time}}` or `503` with `database:"disconnected"` |
| any | unknown `/api/*` | none | `404 {success:false, error:{message}}` |

## Security notes (so far)
- `helmet` sets security headers. `x-powered-by` is disabled.
- CORS allows only `CLIENT_ORIGIN`.
- JSON bodies are limited to 100 KB.
- `mongoose.set('sanitizeFilter', true)` blocks `$`-operator injection in queries.
- Errors never return stack traces. 5xx errors show a generic message.

## Troubleshooting
| Problem | Fix |
|---|---|
| `npm run dev` says port in use | Close the other app or change `PORT` in `server/.env` |
| Page says "Cannot reach the server" | Backend isn't running. Check the `[server]` lines in the terminal |
| Database: disconnected | MongoDB service stopped, wrong `MONGODB_URI`, or (Atlas) your IP isn't allowed |
| Scripts blocked in PowerShell | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once |
