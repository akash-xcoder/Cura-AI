![Cura AI: Patient follow-up & care continuity](docs/banner.png)

# Cura AI

**AI-assisted patient follow-up and care continuity for clinics and hospitals.**

Cura AI helps a clinic make sure that patients who should come back actually do. It watches for the moments where care usually breaks down (a missed appointment, a lab test that was never done, a follow-up visit that quietly slipped past its date), reaches out to the patient automatically, and puts the patients who need a human's attention in front of the right person at the right time.

## Roles

The product is built around three people who all work from the same live data:

- **The care team** (coordinators, reception, nurses) runs the day-to-day follow-up work.
- **The doctor** sees only what needs clinical judgement: red flags, lab reports to review and high-risk patients, plus their calendar and prescriptions.
- **The patient** sees their own reminders, upcoming visit and prescribed medicines, and can confirm, reschedule or ask for a call back.

All clinic data is stored in **Supabase** (Postgres, Auth and Realtime). Every signed-in user works from the same database, and a change made on one screen appears on every other open screen within moments.

---

## Table of contents

1. [The problem Cura AI solves](#the-problem-cura-ai-solves)
2. [How the follow-up workflow works](#how-the-follow-up-workflow-works)
3. [Feature overview](#feature-overview)
4. [Signing in and accounts](#signing-in-and-accounts)
5. [Architecture](#architecture)
6. [Data model](#data-model)
7. [Security model](#security-model)
8. [Getting started](#getting-started)
9. [Environment variables](#environment-variables)
10. [Setting up Supabase](#setting-up-supabase)
11. [Real AI phone calls with Bolna (optional)](#real-ai-phone-calls-with-bolna-optional)
12. [Deploying to Vercel](#deploying-to-vercel)
13. [Project structure](#project-structure)
14. [Troubleshooting](#troubleshooting)
15. [Known limitations and roadmap](#known-limitations-and-roadmap)
16. [Tech stack](#tech-stack)

---

## The problem Cura AI solves

A large share of patients who are asked to return to a clinic never do. The reasons are rarely clinical. People forget, cannot get transport, worry about cost, start to feel better, or never got round to the lab test the doctor ordered. Clinics usually notice only weeks later, if at all, and the follow-up work (phoning patients, rebooking, chasing reports) falls on a small team with little visibility into who matters most.

Cura AI turns that into a tracked, prioritised workflow:

- Every patient has a clearly defined **care gap** and a **due date**.
- Outreach happens **automatically and in stages**, so staff time is spent only where automation has not worked.
- Anything clinically worrying is **escalated to the doctor immediately**, rather than sitting in a call log.
- The clinic gets **measurable results**: how many patients were reached, why they dropped off, and how many came back.

## How the follow-up workflow works

Cura AI tracks three kinds of care gap:

| Care gap | Example |
|---|---|
| **Missed appointment** | The patient did not attend a booked visit. |
| **Pending investigation** | A lab test (for example HbA1c or a lipid profile) was ordered but the report has not arrived. |
| **Overdue follow-up** | A review visit was due on a certain date and has not happened. |

Each gap runs through a two-stage escalation:

```
 Due date reached                 Patient overdue                    Call outcome
 ────────────────▶  WhatsApp  ──────────────────▶  AI voice call  ──────────────────▶  ┌─ Agreed to visit → visit booked on the calendar
                    reminder        no reply                                           ├─ Drop-off reason logged → task for the care team
                                                                                       ├─ Remind to call → follow-up scheduled
                                                                                       └─ Symptoms worsened → RED FLAG to the doctor
```

1. **WhatsApp reminder.** On the due date the patient receives a reminder with simple reply options (confirm, reschedule, upload a report).
2. **AI voice call.** If the patient stays overdue, an AI voice agent calls them. It reminds them of the visit, asks why they dropped off, and screens for warning symptoms.
3. **Structured outcome.** The call produces structured data: the outcome, the drop-off reason, whether there was a red flag, and a preferred visit date if the patient gave one.
4. **Automatic follow-through.** A preferred date books a visit on the doctor's calendar. Every call leaves a follow-up task for the care team. A red flag immediately moves the patient to high risk and alerts their doctor.

## Feature overview

### Care Team dashboard

The operational hub for the people running follow-up day to day. It is organised into the following pages:

| Page | What it is for |
|---|---|
| **Overview** | Headline KPIs (overdue patients, calls made, patients returned), risk breakdown, AI insights and the red-flag feed. |
| **Reception** | Today's arrivals: check patients in, mark no-shows and close visits. |
| **Patients & care gaps** | The full patient directory with filters by care gap, status, risk and doctor. Opens a patient drawer with history, notes and quick actions. |
| **Follow-up calendar** | Upcoming due dates across the clinic, so busy days are visible in advance. |
| **Appointments** | Book, confirm, complete, cancel or mark appointments as missed. |
| **No-show follow-ups** | Patients who missed a visit, with one-click rebooking. |
| **Tasks** | The care team's to-do list. Calls and patient requests create tasks automatically. |
| **Outreach simulator** | Send WhatsApp reminders and run AI voice calls, simulated or real (see Bolna below). |
| **Red flags & severe** | Patients with worsening symptoms or high risk, with review and task actions. |
| **Lab tracker** | Outstanding investigations and reports waiting for review. |
| **Patient progress** | How each patient is moving through follow-up over time. |
| **Call analytics** | Reach rates, outcomes and drop-off reasons from AI calls. |
| **Reports** | Summary reporting for clinic management. |
| **Doctor KPIs** | Per-doctor follow-up performance. |
| **Intake analysis** | Patterns in new registrations and care gaps. |
| **Activity log** | A timestamped record of who did what (care team, doctor, patient, AI agent, system). |
| **Notifications** | Alerts and insights, with acknowledge actions. |
| **Register patient** | Add a new patient with their condition, doctor, care gap and due date. |
| **All guides** | Built-in help for each part of the product. |
| **Settings** | Clinic name, coordinator, reminder preferences, and data backup (export and import). |

### Doctor dashboard

Focused on clinical decisions rather than admin:

- **Urgent AI call red flags**: patients who reported worsening symptoms, with the call summary.
- **Pending lab reports** to review, and **high-risk overdue follow-ups**.
- **Today's schedule**, with "Visit done" and "No-show" actions.
- **Weekly calendar** from 9 AM to 5 PM, with a mini month view, click-to-book and a quick-edit popover.
- **Quick patient brief**: one click shows a patient's risk, last call, drop-off reason, pending tests and due date, and lets the doctor mark them reviewed, reschedule or manage medicines.
- **Prescriptions**: the doctor assigns medicines to each patient (name, strength, and when to take it) or removes them. Patients without a saved prescription are marked "Not set", with the typical medicines for their condition offered as a starting point.

### Patient dashboard

A full-width view of one patient's care:

- **Greeting and to-do count**, plus an urgent banner if their doctor has been alerted about their symptoms.
- **Health readings** (heart rate, blood pressure, weekly doses). These are clearly labelled **sample data**; they are not connected to a device or medical records.
- **Messages from the clinic**: the latest WhatsApp reminder, the outcome of the last check-in call, and a note about their doctor.
- **Your medicines**: exactly what the doctor prescribed. The patient ticks each medicine once taken; ticks are saved per day and reset the next morning.
- **Visit panel**: the doctor's photo, the visit details, and buttons to **confirm** or **reschedule**. Rescheduling opens a month calendar that only offers times the doctor has free.
- **Request a call back** from the care team.

### Shared across all dashboards

- **One live dataset.** An action in any dashboard (a patient confirming, a doctor prescribing, the care team rebooking) appears everywhere straight away.
- **Sync badge** in the top bar: **Live**, **Saving…**, **Connecting…** or **Offline**.
- **Supabase only.** Nothing is stored on the device: no clinic data is kept in `localStorage`. The app shows a loading screen until the data arrives from Supabase, and a "Try again" screen if the database cannot be reached.
- **Clean URLs.** Every page has its own address (`/overview`, `/directory`, `/tasks`, `/doctor`, `/patient` and so on), so pages can be bookmarked and the browser's Back button moves between them. Older `#/page` links still work and are converted automatically.
- **Command palette** (`Ctrl K` or `/`) to jump to any patient or page, plus keyboard shortcuts (`?` lists them).

## Signing in and accounts

Every page requires an account.

- Signed-out visitors are sent to **`/login`**. **`/signup`** creates a new account. After signing in, users return to the page they originally asked for (for example a shared link to `/doctor`).
- Accounts use **email and password** through Supabase Auth. "Forgot password?" sends a reset link by email, and the link opens a "choose a new password" screen.
- On sign up the user picks **Care team**, **Doctor** or **Patient**. This choice only decides which dashboard opens first. It is **not** a permission and does not restrict what the user can see (see [Security model](#security-model)).
- Depending on the Supabase project's settings, new users may need to confirm their email before their first sign in. The sign-up screen tells them when that is the case.
- Signing out returns the user to `/login` and clears the clinic data from the screen.

## Architecture

```
 ┌────────────────────────── Browser (React + Vite) ──────────────────────────┐
 │                                                                            │
 │  AuthProvider ──▶ Auth gate (/login, /signup)                              │
 │                        │ signed in                                         │
 │                        ▼                                                   │
 │  AppProvider (reducer = source of truth in the browser)                    │
 │      │        ▲                                                            │
 │      │ diff   │ realtime changes                                           │
 │      ▼        │                                                            │
 │  lib/sync.js ─┘     (no local data storage)                                │
 │      │                                                                     │
 └──────┼─────────────────────────────────────────────────────────────────────┘
        │ supabase-js (publishable key + user session)
        ▼
 ┌──────────────── Supabase ────────────────┐        ┌──── Vercel Function ────┐
 │  Auth      email/password accounts       │        │  /api/bolna             │
 │  Postgres  6 tables, Row Level Security  │        │  holds BOLNA_API_KEY,   │
 │  Realtime  row changes pushed to clients │        │  calls Bolna's API      │
 └──────────────────────────────────────────┘        └─────────────────────────┘
```

**How the sync layer works** (`src/lib/sync.js`):

1. **Load.** When a user signs in, every table is read and the app state is replaced with what the database holds. If the database is empty, the current demo data is uploaded as the starting point.
2. **Save.** After every change, the app compares its state with what it knows the database holds and writes **only the rows that changed** (inserts, updates and deletes). Writes are batched, run one at a time, and patients are always written before the rows that point at them.
3. **Realtime.** The app subscribes to changes on all six tables. A change made by another user is applied to the local state. The app's own writes echoing back from the database are recognised and ignored, so nothing loops.
4. **No local storage.** Clinic data is held only in memory while the page is open and is always loaded from Supabase. The only things the browser keeps, both in `sessionStorage` and cleared when the tab closes, are the sign-in session and (while signed out) the page the visitor asked for (`cura.next`), so login can return them to it.

The reducer in `src/store/AppContext.jsx` remains the single source of truth in the browser. Components never talk to Supabase directly; they dispatch actions as before, and the sync layer takes care of persistence.

## Data model

All tables live in the `public` schema. Each row stores the app's full record in a `data` column (`jsonb`), so no field is ever lost, plus real, indexed columns for the fields the dashboards filter and sort on.

| Table | Key columns | Notes |
|---|---|---|
| `patients` | `id`, `first_name`, `last_name`, `doctor`, `condition`, `risk`, `status`, `due_date`, `phone` | Includes timeline, notes, call results, WhatsApp log, prescriptions and medicine ticks inside `data`. Indexed on `doctor` and `status`. |
| `appointments` | `id`, `patient_id` → `patients`, `date`, `start_hour`, `status` | Deleted automatically with the patient. Indexed on `patient_id` and `date`. |
| `tasks` | `id`, `patient_id` → `patients`, `done` | Care team to-dos, including tasks created by AI calls and patient requests. |
| `alerts` | `id`, `patient_id` → `patients`, `kind`, `ack` | Red flags and insights shown in notifications and the overview feed. |
| `activity` | `id`, `patient_id` → `patients`, `seq` | The activity log; `seq` keeps newest-first order. The app keeps the latest 300 entries. |
| `app_settings` | `id` (`'main'`) | Clinic settings and counters in a single row. |

Every table also has `created_at` and `updated_at` (kept current by a trigger).

## Security model

- **Row Level Security (RLS)** is enabled on every table.
- Policies allow access only to **signed-in users** (the `authenticated` role). Requests made without a session, including anyone who only has the publishable key, are refused with "permission denied".
- The browser only ever holds the **publishable key** and the signed-in user's session (in `sessionStorage`, cleared when the tab closes). No clinic data is stored on the device. The Supabase **secret / service_role** key is never used in frontend code.
- The Bolna voice API key stays on the server inside the `/api/bolna` Vercel Function.
- The role chosen at sign up is stored in the user's profile metadata and is used **only** to pick the first dashboard. It is never used for access decisions, because users can edit their own metadata.

> **Important:** at this stage, any signed-in user can read and change all clinic data, including someone who signed up as a "Patient". This is fine for a demo or a single trusted team, but not for real patient data. See [Known limitations and roadmap](#known-limitations-and-roadmap).

## Getting started

### Prerequisites

- **Node.js** 18 or newer (20 or later recommended) and npm.
- A **Supabase** project (the free tier is enough).
- Optional: a **Bolna** account for real AI phone calls.

### Install and run

```bash
git clone https://github.com/krishnaxcoder-ctrl/cura-ai.git
cd cura-ai
npm install
cp .env.example .env      # then fill in the values (see below)
npm run dev
```

Open http://localhost:5173. You will be sent to `/login`; create an account at `/signup` first.

### Available scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload. Also serves `/api/bolna` locally. |
| `npm run build` | Creates the production build in `dist/`. |
| `npm run preview` | Serves the production build locally to check it before deploying. |

## Environment variables

Create a `.env` file in the project root (it is ignored by git). `.env.example` lists every variable.

| Variable | Runs in | Required | Description |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Browser | Yes | Your Supabase project URL, e.g. `https://<project-ref>.supabase.co`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser | Yes | The project's **publishable** key (`sb_publishable_…`). |
| `BOLNA_API_KEY` | Server only | No | Bolna API key, used to place real AI phone calls. |
| `BOLNA_AGENT_ID` | Server only | No | The Bolna agent that makes the calls. |
| `BOLNA_FROM_NUMBER` | Server only | No | Caller ID in E.164 format (e.g. `+9198XXXXXXXX`). Defaults to the Bolna account's number. |

**Never** put the Supabase secret or service_role key in a variable starting with `VITE_`. Vite ships every `VITE_` variable to the browser, where anyone can read it.

If the two Supabase variables are missing, the app runs in a demo mode: there is no sign-in, and the demo data lives in memory only (it resets on every reload).

## Setting up Supabase

1. **Create a project** at [supabase.com](https://supabase.com) and copy the project URL and publishable key from **Project Settings → API Keys** into `.env`.
2. **Create the tables.** The schema (tables, indexes, the `updated_at` trigger, RLS policies, grants and realtime) is applied as two migrations: `cura_core_schema` and `cura_signed_in_only`. In a new project, run the equivalent SQL from the Supabase SQL editor or apply it with the Supabase CLI. In short, it:
   - creates the six tables described in [Data model](#data-model),
   - enables RLS on each one, with select, insert, update and delete policies for `authenticated` only,
   - grants those privileges to `authenticated` and revokes them from `anon`, and
   - adds each table to the `supabase_realtime` publication.
3. **Configure Auth.** Under **Authentication → URL Configuration**, set the **Site URL** to your deployed address (and add `http://localhost:5173` as a redirect URL for local work). Password reset and email confirmation links use this address.
4. **Sign up** in the app. The first signed-in user to open an empty database uploads the demo data automatically.

## Real AI phone calls with Bolna (optional)

Out of the box, the AI voice call is a realistic simulation. To place real calls:

1. Create a voice agent in the [Bolna](https://www.bolna.ai) dashboard and note its agent ID.
2. Set `BOLNA_API_KEY` and `BOLNA_AGENT_ID` (and optionally `BOLNA_FROM_NUMBER`) in `.env` locally and in Vercel.
3. In the AI call window, choose **Real phone call (Bolna)**, enter the number, and place the call. The app polls the call status, then logs the transcript, summary, recording and extracted fields through the same flow as simulated calls.

For the best results, give the Bolna agent a follow-up prompt that uses the variables Cura sends (`patient_name`, `doctor`, `condition`, `overdue_item`) and have it extract `reason`, `red_flag` and `preferred_date`, which Cura maps onto call outcomes.

## Deploying to Vercel

1. Import the GitHub repository on [vercel.com](https://vercel.com). Vercel detects Vite automatically (build command `npm run build`, output directory `dist`).
2. Add the [environment variables](#environment-variables) under **Project → Settings → Environment Variables**, for Production and Preview.
3. Deploy.

Notes:

- `vercel.json` rewrites every path except `/api/*` to `index.html`, so `/login`, `/signup` and refreshed deep links load correctly.
- `api/bolna.js` is deployed as a Vercel Function automatically.
- After deploying, set the Supabase Auth **Site URL** to the production address.

## Project structure

```
api/
  bolna.js                  Server proxy for Bolna voice calls (keeps the API key off the browser)
public/
  doctors/                  Doctor photo used on the patient dashboard (see CREDITS.md)
src/
  main.jsx                  App entry: AuthProvider around the app
  App.jsx                   Auth gate (/login, /signup), top bar, role switcher, sync badge
  auth/
    AuthProvider.jsx        Supabase Auth session, sign in / up / out, password reset
    AuthPage.jsx            Login and sign up page (Align UI components)
  store/
    AppContext.jsx          Shared state and reducer, Supabase load / save / realtime hook-up
  lib/
    supabase.js             Supabase browser client (publishable key only)
    sync.js                 Load, diff-and-save and realtime sync with Supabase
    medicines.js            Prescriptions and per-condition default medicines
    callScript.js           Simulated AI call scripts and WhatsApp message templates
    bolna.js                Browser client for /api/bolna
    utils.js, metrics.js    Date helpers and dashboard metrics
  data/
    seed.js                 15 demo patients, doctors, appointments, alerts and trend history
  components/
    ui.jsx, kit.jsx         Shared UI: badges, modal, drawer, toasts, cards
    shell.jsx               Command palette, notifications bell, shortcuts help
    align/                  Align UI component library (button, input, select, modal, …)
  care/                     Care Team dashboard and its pages
  doctor/                   Doctor dashboard, weekly calendar, quick brief, medicines editor
  patient/                  Patient dashboard and booking calendar
```

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| The sync badge says **Offline**, or "Can't reach the clinic database" | The database could not be reached, or the session expired. Check your connection, press **Try again**, or sign in again. Changes that could not be saved are lost when the page is closed, because nothing is stored on the device. |
| Signed out after closing the tab | Expected: the sign-in session is kept in `sessionStorage`, which the browser clears when the tab closes. Sign in again. |
| "Invalid login credentials" | Wrong email or password, or the account does not exist yet. Use **Sign Up** first. |
| "Please confirm your email first" | Email confirmation is on in Supabase. Open the link in the confirmation email, then sign in. |
| Reset or confirmation link opens the wrong site | The Supabase Auth **Site URL** still points elsewhere. Update it under Authentication → URL Configuration. |
| `/login` shows a 404 on the live site | `vercel.json` is missing from the deployment. Make sure it is committed and redeploy. |
| The live site skips the login page | The Supabase environment variables are not set in Vercel, so the app fell back to local demo mode. Add them and redeploy. |
| A screen still shows old content after a deploy | Hard-refresh the page (`Ctrl + Shift + R`). |
| Real calls fail with "BOLNA_API_KEY is not set" | Add the Bolna variables to `.env` (locally) or Vercel (live) and restart or redeploy. |

## Known limitations and roadmap

- **Per-role access control.** Today any signed-in user can see all clinic data. The next step is to assign roles centrally (for example in Supabase `app_metadata`, set by an admin), link patient accounts to their patient record, and tighten the RLS policies so that patients see only their own data and doctors see only their own patients.
- **Health readings are sample data.** Heart rate, blood pressure and adherence on the patient dashboard are generated for demonstration and are labelled as such.
- **WhatsApp is simulated.** Reminders and replies are modelled in the app; connecting a WhatsApp Business provider is a future step.
- **Shared demo reset.** "Reset demo data" replaces the shared database contents for every user and should be disabled in a real deployment.
- **Social sign-in** (Google, Apple) is not configured yet.

## Tech stack

| Area | Technology |
|---|---|
| Frontend | React 18, Vite 5 |
| UI | Align UI components, Radix UI primitives, Tailwind CSS, lucide-react and Remix Icon |
| Charts | Recharts |
| Backend | Supabase: Postgres with Row Level Security, Auth (email and password), Realtime |
| Client SDK | `@supabase/supabase-js` |
| Voice AI | Bolna (optional), through a Vercel Function |
| Hosting | Vercel |

---

Doctor photo credits are listed in `public/doctors/CREDITS.md`.
