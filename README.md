<p align="center">
  <img src="artifacts/wirdcircle/public/quran-icon-192.png" width="92" height="92" alt="Wird al-Quran mark">
</p>

<h1 align="center">Wird al-Quran</h1>

<p align="center">A Quran reading habit you can sustain and share.</p>

<p align="center">
  <a href="https://wird-al-quran.vercel.app/"><strong>Open the app</strong></a> ·
  <a href="#try-the-judge-demo">Try the Judge Demo</a> ·
  <a href="BUILDGOOD-VIDEO-SCRIPT.txt">BuildGood video script</a> ·
  <a href="DEPLOYMENT.md">Deployment guide</a>
</p>

## Why Wird al-Quran?

Many Muslims want to read and understand the Quran regularly. The hard part is often deciding what to read today, finding time to return tomorrow, and understanding what the passage is saying. Younger readers already know how a streak can make returning feel natural. Wird al-Quran brings that familiar idea into a daily reading practice, with a goal you choose, room to pause, and a Circle to read alongside.

A **wird** is a portion you return to regularly. One ayah can be a place to begin.

## Your daily Wird

| Feature | What you can do |
| --- | --- |
| **Daily reading goal** | Choose a preset or set your own target in ayahs, Surahs, Rukus, pages, or Paras. Mark ayahs as read and watch your progress update. |
| **Reading streak and log** | See consecutive days of reading, your best streak, and your recent reading days. Open the Hijri calendar to see your past progress and adjust the date for local moon sighting. |
| **Excused pause** | Pause your daily commitment during a break and resume when you are ready. |
| **Daily reading reminder** | Opt in from **Goal & Preferences**. A browser notification can arrive even with the tab closed. Wird skips delivery for a completed goal or active pause that has synced from the device. Tap the notification to return to Read. |
| **Personal preferences** | Add the name you want on Home and your personal cards. Choose light or dark mode, and adjust the reader to suit you. |

### Celebrate a milestone and pass it on

Completing the day’s goal unlocks its **Daily Wird** card. Longer streaks and completed portions unlock their own cards. A newly earned card can open after you log the reading, and cards use your progress and can include your name. The **Wird Milestones** gallery lets you return to an earned card, and **Share Studio** lets you share it from a supported device or download a PNG for a story, status, or message.

| Milestone | How you earn it |
| --- | --- |
| Daily Wird | Finish the reading goal you set for today |
| Weekly Streak | Complete seven consecutive reading days |
| Istiqamah | Complete a 30-day streak |
| Para completion | Finish a Para in the reader |
| Khatam | Finish all 30 Paras |

## Read together in a Khatam Circle

Create a Circle for family, friends, or a study group, then share its invite link or code. Each person joins with a display name.

- **Complete Khatam.** Divide the 30 Paras among the group. Claim an available Para, open it in the reader, and see each member’s ayah progress as they mark their reading. Completed Paras count toward one shared Khatam.
- **Shared Daily Goal.** Give everyone the same daily target, then see how much the Circle has read together. Members can cover a portion when someone needs help.
- **Circle settings.** Hosts can remove members or delete their Circle. Members can leave. Unfinished assignments reopen, and completed Paras stay in the group total. An eligible member can take over when the host leaves.
- **Group progress cards.** Share the Circle’s progress as a card when the group wants to celebrate together.

## Read and understand the Quran

| Feature | What you can do |
| --- | --- |
| **Browse and resume** | Search and jump by Surah, Para, Ruku, or page. Return to the passage and ayah you were reading. |
| **Mushaf and Study views** | Switch between a page-style Arabic view with QPC V4 Tajweed and Surah calligraphy, and a study view with translation and word details. Adjust text size for comfortable reading. |
| **Recitation and context** | Open Surah context above the verses to read the background and themes. Listen to available audio and use the ayah menu to share an ayah card or ask about it. |
| **Reading progress** | Mark through an ayah or mark the displayed passage. The app applies it to your personal goal and any relevant Circle assignment. |
| **Quran Companion** | Ask about the open passage or search across the Quran. Simple questions get direct answers. Tafsir requests can show Ibn Kathir commentary in English or Arabic. The Companion keeps related ayahs clickable when they share a commentary entry. |

Wird uses Quran Foundation’s **Content API** for Arabic text, translations, tafsir, and recitations. Its live Companion uses Quran Foundation **Search** for broader questions and can use Gemini to rank retrieved sources. The app verifies the cited ayahs against the Quran content it fetched. [Quran Foundation API documentation](https://api-docs.quran.foundation/)

Wird uses the [Quranic Universal Library](https://qul.tarteel.ai/) for the V4 Tajweed page fonts, Surah headings, and Ibn Kathir commentary. The Mushaf loads its fonts as the corresponding pages approach the viewport and displays Quran Foundation's Arabic text while they load. Companion searches Quran Foundation and a server-side index of the bundled Hafs script, Saheeh International translation, and English transliteration. It can compare translations or show translator footnotes and transliteration for a named ayah. Ibn Kathir commentary and QUL Surah information provide additional context, and verse references are verified with Quran Foundation.

Use **Guide** in the top bar to open the walkthrough for Home, Read, or Circle in regular use or Judge Demo.

## Try the Judge Demo

1. Open [Wird al-Quran](https://wird-al-quran.vercel.app/) and choose **Try Judge Demo** on Home.
2. Enter a demo name and choose **1 Surah** as the daily goal. Home, Read, and Circle each have their own first-visit walkthrough. Use **Guide** in the top bar to replay the current screen.
3. Open **Read**, finish Al-Fatihah, and choose **Mark shown ayahs read**. The Daily Wird card opens when you complete the goal.
4. Open **Circle** to explore the sample group, its member progress, and Para assignments.
5. In the **Quran Companion**, try `What is this passage about?`, then `its tafseer`. Switch to **Across the Quran** to ask for the story of Musa.

Demo name, goals, and progress stay in the demo session. To try real notifications, exit Judge Demo Mode, open **Goal & Preferences**, turn on **Daily reading reminder**, and choose **Preview notification**. The daily reminder uses the local-time window shown in Preferences. On iPhone and iPad, add the app to the Home Screen first. [Web Push on iOS and iPadOS](https://webkit.org/blog/13878/)

## How it’s built

- **Website** · Vite, React, TypeScript, Tailwind CSS, and Radix UI
- **API** · Express on Vercel, with Quran Foundation credentials stored on the server
- **Data** · Neon Postgres for Circles, reminder subscriptions, and shared Companion limits. Personal preferences and reading progress are stored in the browser. Reminders sync the day your goal was completed, your pause status, and your device’s time zone.
- **Notifications** · Web Push and a service worker, with a protected daily Vercel Cron job

### Run locally

Use Node.js 24 and pnpm 10.33.0. On Windows, run these shell commands from Git Bash. Set up Neon and API environment variables using the [deployment guide](DEPLOYMENT.md).

```sh
pnpm install --frozen-lockfile
pnpm run typecheck:libs
pnpm --filter @workspace/api-server build
PORT=8080 node --env-file=.env.local artifacts/api-server/dist/index.mjs
```

In another terminal, start the website with the local API proxy.

```sh
WIRD_DEV_API_ORIGIN=http://127.0.0.1:8080 pnpm --filter @workspace/wirdcircle dev
```

Open [the local app](http://localhost:3000). The [deployment guide](DEPLOYMENT.md) covers the Neon schema, the two Vercel projects, and production reminders.

### Refresh the QUL assets

The production builds use the generated page assets and commentary indexes. To refresh them, put the licensed exports in root folders `qul-bundle` and `qul-bundlev4`. Install `fonttools` and `brotli` with Python, then run `python scripts/import-qul.py`. The import checks every ayah marker and each page font's glyph coverage. Change the versioned asset URL when publishing revised page files so browsers can pick up the new version.

## Feedback

Use **Send feedback** in **Goal & Preferences** to report a bug or suggest an improvement. [Open the feedback form](https://tally.so/r/WJAP4Q)
