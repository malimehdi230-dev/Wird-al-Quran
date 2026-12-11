# Deploy Wird al-Quran on Vercel Hobby

Import the same GitHub repository twice under your personal Vercel account. The Express project serves the Quran API and Circles. The Vite project serves the website and forwards its `/api/**` requests to Express.

## 1. Initialize Postgres

Create a Neon Free database and open its **SQL Editor**. Run [`lib/db/bootstrap.sql`](lib/db/bootstrap.sql) once on the empty database. The script creates the `squads`, `squad_members`, and `circle_portions` tables. Copy the **pooled** connection string from Neon’s **Connect** dialog for the API.

If you prefer the command line, use the direct connection string for Drizzle in PowerShell from the repository root.

```powershell
$neonDirectUrl = Read-Host "Neon direct connection string" -AsSecureString
$env:DATABASE_URL = [System.Net.NetworkCredential]::new("", $neonDirectUrl).Password
try {
  pnpm.cmd --filter @workspace/db run push
} finally {
  Remove-Item Env:DATABASE_URL
}
```

## 2. Deploy the API

In Vercel, import the repository and set the **Root Directory** to `artifacts/api-server`. The checked-in configuration selects Express, which loads `src/app.ts`. Keep **Include source files outside of the Root Directory** enabled for the workspace libraries. Leave the install and build commands at their defaults.

Set these variables in the API project’s **Production** environment.

| Variable           | Value                                     |
| ------------------ | ----------------------------------------- |
| `DATABASE_URL`     | Neon pooled connection string             |
| `QF_CLIENT_ID`     | Quran Foundation production client ID     |
| `QF_CLIENT_SECRET` | Quran Foundation production client secret |
| `QF_ENV`           | `production`                              |

Set `ENABLE_EXPERIMENTAL_COREPACK=1` if the build selects a version of pnpm other than the one pinned in the repository.

Open `/api/healthz` on the API’s production domain and check that it returns `{"status":"ok"}`. Then open `/api/quran/chapter/114` and check for An-Nas.

## 3. Deploy the website

Import the repository in a second project with **Root Directory** set to `artifacts/wirdcircle`. Keep **Include source files outside of the Root Directory** enabled. The checked-in Vercel config sets the Vite build and output directory.

Add `WIRD_API_ORIGIN` to the website’s **Production** environment. Use the API’s stable production origin, for example `https://wird-al-quran-api.vercel.app`. Use that same value for the website’s Preview environment if preview builds should connect to the production API. For isolated previews, use a preview API backed by a separate database.

## 4. Verify the judge link

On the website’s production domain, check `/api/healthz` and `/api/quran/chapter/114` again to verify the rewrite. In the website, complete the Judge Demo and download the Daily Wird card. Exit Demo and create a Circle to verify the Postgres connection, then use the Circle’s join code in a private browser window to confirm that it can be retrieved from another session.
