# Face Attendance (DTR) — Vercel + Supabase

Kiosk recognizes the face, checks GPS against allowed locations, and records TIME IN / TIME OUT
(first scan = in, next = out, repeat for lunch breaks). Admin prints a Daily Time Record.

Static pages in `public/`, serverless functions in `api/`, database on Supabase (Postgres).

## 1) Supabase
1. Create a project at supabase.com.
2. SQL Editor > New query > paste `supabase.sql` > Run.
3. Copy the **Project URL** (Connect button at the top of the project). Then go to Settings > API Keys, create/copy the **secret key** (starts with `sb_secret_`).
   (Older projects may only show the legacy `service_role` key; it also works, but Supabase is retiring it.)
   Paste the secret key into the `SUPABASE_SERVICE_ROLE_KEY` variable. It is used only by the server functions. Never put it in public files.

## 2) Put the code on GitHub, then Vercel
1. Create a GitHub repo and upload this folder (the `.gitignore` already keeps secrets out).
2. vercel.com > Add New Project > import the repo. Framework preset: **Other**. No build command needed.
3. Before deploying, add Environment Variables (see `.env.example`):
   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `AUTH_SECRET`
   (optional: `APP_TIMEZONE`, `MATCH_THRESHOLD`, `MIN_GAP_SECONDS`, `MAX_GPS_ACCURACY_M`).
4. Deploy. Vercel gives you an https:// address, so camera and GPS work.

## 3) Use it
1. `https://YOUR-APP.vercel.app/admin/login.html` — log in with ADMIN_USERNAME / ADMIN_PASSWORD.
2. **Locations**: stand at the workplace, "Use my current location", set a radius, save.
3. **Employees**: register people and capture their face. "Block" removes permission to use face recognition.
4. Kiosk is the home page `/`. **DTR** page shows and prints the records.

## Test locally (optional)
`npm i -g vercel`, copy `.env.example` to `.env` and fill it, then run `vercel dev`.

## Notes and limits
- Face data and attendance are only reachable through the server (Row Level Security is on, no public policies).
- The kiosk page lists allowed locations publicly (name + coordinates) so it can show "inside / outside".
- No liveness check: a photo or a phone screen of a face may fool it.
- GPS comes from the browser and can be faked with a mock-location app. Use one supervised kiosk device for stricter control.
- A time-in left open past midnight is not auto-closed; it shows a missing Out in the DTR.
- Times are saved in UTC and shown in APP_TIMEZONE (default Asia/Manila).
