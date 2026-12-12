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

In Vercel, import the repository and set the **Root Directory** to `artifacts/api-server`. The checked-in configuration selects Express, which loads the compiled app through `app.mjs`. Keep **Include source files outside of the Root Directory** enabled for the workspace libraries. Leave the install and build commands at their defaults.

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

The API rewrite in `artifacts/wirdcircle/vercel.json` uses `https://wird-al-quran-api.vercel.app`. Update the rewrite destination if you deploy a separate copy of the API.

## 4. Verify the judge link

On the website’s production domain, check `/api/healthz` and `/api/quran/chapter/114` again to verify the rewrite. In the website, complete the Judge Demo and download the Daily Wird card. Exit Demo and create a Circle to verify the Postgres connection, then use the Circle’s join code in a private browser window to confirm that it can be retrieved from another session.

## 5. Enable the Quran Companion

For an existing Neon database, run [`lib/db/companion.sql`](lib/db/companion.sql) in the Neon SQL Editor before deploying the new API. A fresh database initialized with `bootstrap.sql` already has the table. The companion uses this table for shared request limits across Vercel instances.

The companion uses the API project’s Quran Foundation credentials. Enable the production `search` scope in the Quran Foundation Developer Console for questions across the Quran. Tafsir requests use Ibn Kathir’s commentary from the Content API. Gemini is optional and ranks verified source excerpts using search terms. The app renders source text directly and validates every reference against the verses it fetched.

| Optional API project variable | Value |
| --- | --- |
| `GEMINI_API_KEY` | Gemini API key, stored only on the Express project |
| `GEMINI_API_KEY_BACKUP_1`, `GEMINI_API_KEY_BACKUP_2` | Optional replacement credentials for an invalid or expired key |
| `GEMINI_MODEL` | Exact Gemini text model ID available to that key |
| `COMPANION_RATE_SECRET` | Stable random secret for hashing client networks |
| `COMPANION_ORIGINS` | Comma-separated HTTPS origins when deploying the website to additional domains |

The API enforces 8 questions per minute and 45 per day per IPv4 address or IPv6 /64, with shared limits of 60 per minute and 900 per day. Optional Gemini requests have their own shared limits of 5 per minute and 100 per day. The app displays the retry time when a question is throttled.

On a Gemini quota response, the API pauses Gemini calls across instances and continues answering from Quran sources. Backup credentials are used for authentication failures. Import Gemini keys as Secrets in the Express project's environment settings and redeploy the API project.

In **Read**, open **Ask about this passage**, switch to **Across the Quran**, and ask about patience. Open a citation to verify that it jumps to the ayah. You can also ask about Quranic topics such as wudu or qiblah from this companion.

## 6. Enable Circle member progress

Run [`lib/db/circle-progress.sql`](lib/db/circle-progress.sql) in the Neon SQL Editor for an existing database before deploying the new API. Fresh databases initialized with `bootstrap.sql` already include the columns. Deploy the API and website from the same revision.

Run [`lib/db/circle-management.sql`](lib/db/circle-management.sql) on existing databases before deploying Circle management. The column keeps completed Para assignments attributed when someone leaves. Fresh databases already include it.

Create a Khatam Circle, join it from a second browser session, and claim a Para. Mark some ayat as read from the first session. In the second session, open **Member progress** and wait for it to refresh or use **Refresh member progress**. Repeat with a Shared Daily Goal to check the daily reading count.

## 7. Enable daily Web Push reminders

Run [`lib/db/reminders.sql`](lib/db/reminders.sql) on an existing database. Fresh databases get the table from `bootstrap.sql`.

Generate one VAPID key pair with `pnpm --filter @workspace/api-server exec web-push generate-vapid-keys`. Save the results to the API project’s production environment as `REMINDER_VAPID_PUBLIC_KEY` and `REMINDER_VAPID_PRIVATE_KEY`. Set a random `CRON_SECRET` in the same project. Keep the private key and cron secret in server-side settings. Use a stable VAPID key pair so existing browser subscriptions stay valid. `REMINDER_VAPID_SUBJECT` can override the default contact URL for another deployment.

Deploy the API and website. The API’s `vercel.json` schedules delivery once a day during the hour starting at 14:00 UTC. On Hobby, this is an approximate window. Preferences shows that window in the device’s local time. [Vercel Cron timing on Hobby](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)

On the deployed website, open **Goal & Preferences** and switch on **Daily reading reminder**. Allow browser notifications and use **Preview notification** to check the device’s notification settings. On iPhone or iPad, open the app from your Home Screen first. The preview appears immediately. The scheduled job delivers actual daily reminders based on reading progress synced from that device. [WebKit Web Push support](https://webkit.org/blog/13878/)
