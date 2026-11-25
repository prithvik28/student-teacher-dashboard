# Deploying the Student–Teacher Dashboard (free tier)

One Render "Web Service" runs Express, which serves both the API (`/api/...`) and the built React app.
The database is a free MongoDB Atlas cluster. Everything uses FAKE demo data only.

| Part | Where | Cost |
|---|---|---|
| Code | GitHub (private repository) | free |
| Database | MongoDB Atlas, free M0 cluster | free |
| Website + API | Render, free Web Service | free (sleeps after ~15 min idle; first visit then takes ~1 minute) |

## A. Put the code on GitHub
1. Check Git is installed: in PowerShell run `git --version`. If it's not found, install "Git for Windows" (defaults are fine) and reopen PowerShell.
2. Sign in to GitHub → **+** (top right) → **New repository** → name `student-teacher-dashboard` → **Private** → do NOT add a README → **Create repository**.
3. In PowerShell, inside the project folder (the one with `client`, `server`, `README.md`):
   ```
   git config --global user.name "Your Name"
   git config --global user.email "you@example.com"
   git remote add origin https://github.com/YOUR-USERNAME/student-teacher-dashboard.git
   git push -u origin main
   ```
   A browser window asks you to sign in to GitHub the first time.
4. Refresh the GitHub page: you should see the folders. `.env` must NOT be there (it is ignored on purpose).
5. Teammates: repository **Settings → Collaborators → Add people**.

## B. Create the database (MongoDB Atlas)
1. Sign up at MongoDB Atlas → create a **free (M0)** cluster, provider any, region **Mumbai (ap-south-1)** if offered.
2. **Database Access** → Add user → username `dashboard_app` → **Autogenerate password** → copy it somewhere safe → role **Read and write to any database**.
   Use letters and numbers only (no `@ : / ? #`), or the connection string breaks.
3. **Network Access** → Add IP address → **Allow access from anywhere** (`0.0.0.0/0`). Render's free plan has no fixed IP, so this is needed; the strong password is what protects the database.
4. **Connect → Drivers** → copy the connection string. It looks like
   `mongodb+srv://dashboard_app:<db_password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
   Replace `<db_password>` with the password, and add the database name before the `?`:
   `...mongodb.net/student_teacher_dashboard?retryWrites=true&w=majority`

## C. Put the fake demo data into Atlas (from your PC)
1. Open `server\.env` in Notepad.
2. Put `#` in front of your current `MONGODB_URI=` line, and add a new line with the Atlas string:
   ```
   #MONGODB_URI=mongodb://127.0.0.1:27017/student_teacher_dashboard
   MONGODB_URI=mongodb+srv://dashboard_app:PASSWORD@cluster0.xxxxx.mongodb.net/student_teacher_dashboard?retryWrites=true&w=majority
   ```
3. Choose a NEW demo password for the public site (letters + digits, 12+ characters), set `SEED_DEMO_PASSWORD=` to it, save.
4. Run `npm run seed:reset`. You should see "Fake assignments: 4".
5. To go back to your local database, swap the `#` back.

## D. Put the app online (Render)
1. Sign up at Render with your GitHub account.
2. **New → Web Service** → connect the `student-teacher-dashboard` repository.
3. Settings:
   | Field | Value |
   |---|---|
   | Language / Runtime | Node |
   | Branch | main |
   | Root Directory | (leave empty) |
   | Build Command | `npm install --include=dev && npm run build` |
   | Start Command | `npm start` |
   | Instance type | Free |
4. **Environment variables** (Add Environment Variable for each):
   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `MONGODB_URI` | the Atlas string from B4 |
   | `JWT_SECRET` | a NEW random value: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
   | `CLIENT_ORIGIN` | your Render address, e.g. `https://student-teacher-dashboard.onrender.com` (fill in after the first deploy, then redeploy) |
   | `GEMINI_API_KEY` | leave out for demo mode, or your key (only here, never in GitHub). Optional: `GEMINI_MODEL`, `GEMINI_TIMEOUT_MS` |
   Render sets `PORT` itself. Don't add `SEED_DEMO_PASSWORD` (seeding is refused in production on purpose).
5. **Create Web Service**. Wait for "Your service is live". Open the address and sign in with a demo account + the password from C3.
6. Health check: open `https://YOUR-ADDRESS/api/health` → `"database":"connected"`.

## Updating later
Commit and push (`git add -A`, `git commit -m "message"`, `git push`). Render redeploys automatically.

## Troubleshooting
- Build fails with "vite: not found" → the Build Command is missing `--include=dev`.
- Health says database disconnected → wrong `MONGODB_URI`, password has special characters, or Network Access isn't `0.0.0.0/0`.
- Login fails on the site → use the password from step C3 (the one used to seed Atlas).
- First visit is slow → normal on the free plan (the server wakes up).
