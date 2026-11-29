![Cura AI: Patient follow-up & care continuity](docs/banner.png)

# Cura AI

**AI-assisted patient follow-up and care continuity for clinics and hospitals.**

Cura AI helps a clinic make sure that patients who should come back actually do. It watches for the moments where care usually breaks down (a missed appointment, a lab test that was never done, a follow-up visit that quietly slipped past its date), reaches out to the patient automatically, and puts the patients who need a human's attention in front of the right person at the right time.

## Roles

The product is built around three people who all work from the same live data:

- **The care team** (coordinators, reception, nurses) runs the day-to-day follow-up work.
- **The doctor** sees only what needs clinical judgement: red flags, lab reports to review and high-risk patients, plus their calendar and prescriptions.
- **The patient** sees their own reminders, upcoming visit, readings and prescribed medicines, and can confirm, reschedule, ask for a call back or press Emergency.

The care team creates the sign-ins for patients and doctors from inside the app, so nobody has to sign up on their own.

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
    - [Automatic call 2 minutes before a visit](#automatic-call-2-minutes-before-a-visit)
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
| **Patients & care gaps** | The full patient directory with filters by care gap, status, risk and doctor. Every row has WhatsApp, **AI call** and view buttons; the AI call works for every patient, whatever their status. Clicking a row opens the patient drawer (history, notes, reassign doctor, create a login); clicking the dimmed area closes it. |
| **Follow-up calendar** | Upcoming due dates across the clinic, so busy days are visible in advance. |
| **Appointments** | Book, confirm, complete, cancel or mark appointments as missed. Booking a visit schedules its automatic AI call. |
| **Tasks** | The care team's to-do list. Calls and patient requests create tasks automatically. |
| **Reception** | Today's arrivals: check patients in, mark no-shows and close visits. |
| **Red flags & severe** | Patients with worsening symptoms or high risk, with review and task actions. |
| **Patient progress** | How each patient is moving through follow-up over time. |
| **Call analytics** | Reach rates, outcomes and drop-off reasons from AI calls. |
| **Reports** | Summary reporting for clinic management. |
| **Doctor KPIs** | Per-doctor follow-up performance. |
| **Register patient** | Add a new patient with their condition, doctor, care gap and due date. Optionally give them an email and password (with a "Make easy password" button); a share card then lets you copy the login or send it on WhatsApp. |
| **Add doctor** | Add a doctor with name, specialty and phone. With an email and password they also get their own sign-in to the doctor dashboard. New doctors appear straight away in every doctor list (assigning patients, filters, KPIs, reports, the doctor dashboard). |
| **Settings** | Clinic name, coordinator, reminder preferences, the verified phone numbers for real AI calls, and data backup (export and import). |

The top bar also has the notifications bell (alerts and insights, with acknowledge actions). The WhatsApp and AI call windows open from any patient.

### Doctor dashboard

Focused on clinical decisions rather than admin:

- **Urgent AI call red flags**: patients who reported worsening symptoms, with the call summary.
- **Pending lab reports** to review, and **high-risk overdue follow-ups**.
- **Today's schedule**, with "Visit done" and "No-show" actions. Marking a visit done or a no-show cancels its AI call.
- **Weekly calendar** covering the **whole day (12 AM to 12 AM)**. It scrolls inside the card, keeps the day names pinned, and opens at the current time. Includes a mini month view, click-to-book at any hour and a quick-edit popover. Visit times can be set to the minute with the time picker. Booking or moving a visit schedules the [automatic AI call](#automatic-call-2-minutes-before-a-visit).
- **Quick patient brief**: one click shows a patient's risk, last call, drop-off reason, pending tests and due date, and lets the doctor mark them reviewed, reschedule, schedule an AI call at a chosen time, or manage medicines.
- **Prescriptions**: the doctor assigns medicines to each patient (name, strength, and when to take it, with stock photos for common medicines) or removes them, and records the patient's **heart rate and blood pressure** in the same window. Patients without a saved prescription are marked "Not set", with the typical medicines for their condition offered as a starting point.
- **Doctor picker**: a doctor who signs in lands on their own view (matched by name); the picker switches to another doctor's view.

### Patient dashboard

A full-width view of one patient's care:

- **Greeting and to-do count**, plus an urgent banner if their doctor has been alerted about their symptoms.
- **Health readings**: the heart rate and blood pressure the doctor recorded at the last visit, and how many of today's medicines were taken. Until the doctor records a reading, the card says it will be added at the visit.
- **Emergency** button: "Talk to a doctor now" alerts the care team and doctor straight away.
- **Messages from the clinic**: the latest WhatsApp reminder, the outcome of the last check-in call, and a note about their doctor.
- **Your medicines**: exactly what the doctor prescribed. The patient ticks each medicine once taken; ticks are saved per day and reset the next morning.
- **Visit panel**: the doctor's photo, the visit details, and buttons to **confirm** or **reschedule**. Rescheduling opens a month calendar (today included) with the doctor's free half-hour slots, plus **Pick an exact time**: any time of day to the minute, checked so it isn't already past and doesn't clash with the doctor's bookings. A patient's reschedule is sent as a request; it does **not** schedule an AI call (only staff bookings do).
- **Request a call back** from the care team.

### Shared across all dashboards

- **One live dataset.** An action in any dashboard (a patient confirming, a doctor prescribing, the care team rebooking) appears everywhere straight away.
- **Sync badge** in the top bar: **Live**, **Saving…**, **Connecting…** or **Offline**.
- **Supabase only.** Nothing is stored on the device: no clinic data is kept in `localStorage`. The app shows a loading screen until the data arrives from Supabase, and a "Try again" screen if the database cannot be reached.
- **Clean URLs.** Every page has its own address (`/overview`, `/directory`, `/tasks`, `/doctor`, `/patient` and so on), so pages can be bookmarked and the browser's Back button moves between them. Older `#/page` links still work and are converted automatically.
- **Command palette** (`Ctrl K` or `/`) to jump to any patient or page, plus keyboard shortcuts (`?` lists them).

## Signing in and accounts

Every dashboard requires an account.

- Signed-out visitors see the **home page** at `/`. Its only call to action is a glowing **Log in** button (plus Log in in the top bar), which opens **`/login`**. The home page no longer links to sign up. After signing in, users return to the page they originally asked for (for example a shared link to `/doctor`).
- The login page has one-click **demo accounts** for the care team, a doctor and a patient.
- Accounts use **email and password** through Supabase Auth. "Forgot password?" sends a reset link by email, and the link opens a "choose a new password" screen.
- **Patient logins** are created by the care team, either on **Register patient** or later from the patient drawer. The account is confirmed straight away, gets the `patient` role and is linked to that patient record.
- **Doctor logins** are created by the care team on **Add doctor**. Only care team accounts can do this.
- Both run through the server function `/api/patient-account`, which holds the Supabase secret key (see [Environment variables](#environment-variables)).
- **`/signup`** still exists for creating an account by hand. The role picked there (**Care team**, **Doctor** or **Patient**) is copied once into the account's `app_metadata` by a database trigger and decides which dashboard the user can open.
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
 ┌──────────────── Supabase ────────────────┐        ┌──── Vercel Functions ──────────┐
 │  Auth      email/password accounts       │        │  /api/bolna                    │
 │  Postgres  6 tables, Row Level Security  │◀───────│    holds BOLNA_API_KEY, places │
 │  Realtime  row changes pushed to clients │        │    and schedules AI calls      │
 └──────────────────────────────────────────┘        │  /api/patient-account          │
                                                     │    holds SUPABASE_SECRET_KEY,  │
                                                     │    creates patient and doctor  │
                                                     │    logins                      │
                                                     └────────────────────────────────┘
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
| `app_settings` | `id` (`'main'`) | Clinic settings and counters in a single row, including the doctors added on **Add doctor** (`settings.doctors`) and the live-call settings (`settings.liveCalls`: on/off and the verified phone numbers). |

Every table also has `created_at` and `updated_at` (kept current by a trigger).

## Security model

- **Row Level Security (RLS)** is enabled on every table. Requests made without a session, including anyone who only has the publishable key, are refused with "permission denied".
- **Roles live in `app_metadata`** (`care`, `doctor` or `patient`), which users cannot edit themselves. A database trigger sets it when an account is created; logins made by the care team get their role from the server function.
- **Patients see only their own record** (the patient row linked to their account and the rows that belong to it). Clinic staff (care team and doctors) see all clinic data.
- The browser only ever holds the **publishable key** and the signed-in user's session (in `sessionStorage`, cleared when the tab closes). No clinic data is stored on the device.
- **Secrets stay on the server.** The Supabase **secret / service_role** key is used only inside `/api/patient-account`, and the Bolna API key only inside `/api/bolna`. Both functions check the caller's session and role first: only staff can place calls or create patient logins, and only the care team can create doctor logins.
- **Real calls only go to verified numbers.** `/api/bolna` refuses any number that is not on the verified list in Settings, and refuses all calls while live calls are switched off.

> **Important:** every staff account can still read and change all clinic data, and a doctor is not limited to their own patients. That is fine for a demo or a single trusted team. See [Known limitations and roadmap](#known-limitations-and-roadmap).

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
| `npm run dev` | Starts the Vite dev server with hot reload. Also serves `/api/bolna` and `/api/patient-account` locally (the same files Vercel runs). |
| `npm run build` | Creates the production build in `dist/`. |
| `npm run preview` | Serves the production build locally to check it before deploying. |

## Environment variables

Create a `.env` (or `.env.local`) file in the project root. Git ignores every `.env*` file. `.env.example` lists every variable.

| Variable | Runs in | Required | Description |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Browser | Yes | Your Supabase project URL, e.g. `https://<project-ref>.supabase.co`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Browser | Yes | The project's **publishable** key (`sb_publishable_…`). |
| `BOLNA_API_KEY` | Server only | No | Bolna API key, used to place real AI phone calls. |
| `BOLNA_AGENT_ID` | Server only | No | The Bolna agent that makes the calls. |
| `BOLNA_FROM_NUMBER` | Server only | No | Caller ID in E.164 format (e.g. `+9198XXXXXXXX`). Defaults to the Bolna account's number. |
| `SUPABASE_SECRET_KEY` | Server only | For logins | The Supabase **secret** key (`sb_secret_…`, or the legacy service_role key). Used only by `/api/patient-account` to create patient and doctor logins. Without it, those screens show "Patient logins are not set up yet". |

After adding or changing a server variable, restart `npm run dev`; on Vercel, redeploy.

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
3. In **Care team → Settings**, switch live calls on and add the **verified phone numbers** (the numbers your Bolna account is allowed to ring). Calls to any other number are refused.
4. In the AI call window, choose **Real phone call (Bolna)** and place the call. The app polls the call status, then logs the transcript, summary, recording and extracted fields through the same flow as simulated calls.

**The agent ("Priya from Cura AI")** speaks **English by default**: its speech recognition is set to English, it greets with "Hello! This is Priya calling from Cura AI.", and its prompt tells it to switch to Hindi only if the patient speaks Hindi or asks for it. Cura sends the variables `patient_name`, `first_name`, `doctor`, `condition` and `overdue_item`. Results come back through Bolna dispositions (`preferred_date`, `preferred_time`, `preferred_when_said`, `reason`, `red_flag`), which Cura maps onto call outcomes.

**Calling hours:** the agent has **no calling-hours limit** on Bolna, so calls go out at any time of day. Bolna's limit applies to *scheduled* calls: with a 9 AM to 9 PM window set, a call scheduled for 11:48 PM would be moved to 9 AM the next day. If you set a window again, late-night demos will stop ringing.

### Automatic call 2 minutes before a visit

When the **doctor or care team** books or moves a visit (doctor calendar, Appointments, Reception, or a WhatsApp reschedule), Cura asks Bolna to call the patient **2 minutes before the visit**. Bolna holds the call and dials it itself, so nobody needs Cura open. For example, an 11:30 PM visit is called at 11:28 PM.

- A visit booked **less than 3 minutes ahead** is called about **1 minute after booking**, so a demo never has to wait.
- Each patient has one scheduled call. Moving the visit moves the call; marking it **Visit done**, **No-show** or **Cancelled** cancels it.
- A reschedule made by the **patient** in the patient app does not schedule a call.
- The call only rings if the patient's phone is on the verified list in Settings.

## Deploying to Vercel

1. Import the GitHub repository on [vercel.com](https://vercel.com). Vercel detects Vite automatically (build command `npm run build`, output directory `dist`).
2. Add the [environment variables](#environment-variables) under **Project → Settings → Environment Variables**, for Production and Preview.
3. Deploy.

Notes:

- `vercel.json` rewrites every path except `/api/*` to `index.html`, so `/login`, `/signup` and refreshed deep links load correctly.
- `api/bolna.js` and `api/patient-account.js` are deployed as Vercel Functions automatically.
- Pushing to `main` deploys production automatically (all work goes straight to `main`).
- Set the server variables (`BOLNA_*`, `SUPABASE_SECRET_KEY`) for Production. A new variable only takes effect after the next deployment.
- After deploying, set the Supabase Auth **Site URL** to the production address.

## Project structure

```
api/
  bolna.js                  Server proxy for Bolna voice calls (keeps the API key off the browser)
  patient-account.js        Creates patient and doctor logins (keeps the Supabase secret key off the browser)
public/
  brand/                    Cura AI logo
  doctors/                  Doctor photo used on the patient dashboard (see CREDITS.md)
  medicines/                Stock photos of common medicines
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
    visitCalls.js           Automatic AI call 2 minutes before staff-booked visits
    doctors.js              Clinic doctor list (built-in + added doctors), doctor-login client
    patientAccount.js       Patient-login client for /api/patient-account
    utils.js, metrics.js    Date helpers and dashboard metrics
  data/
    seed.js                 15 demo patients, doctors, appointments, alerts and trend history
  components/
    ui.jsx, kit.jsx         Shared UI: badges, modal, drawer, toasts, cards
    shell.jsx               Command palette, notifications bell, shortcuts help
    align/                  Align UI component library (button, input, select, modal, …)
  home/                     Public home page shown at /
  care/                     Care Team dashboard and its pages (incl. AddDoctor.jsx, Registration.jsx)
  doctor/                   Doctor dashboard, full-day weekly calendar, quick brief, medicines editor, schedule AI call
  patient/                  Patient dashboard, booking calendar and the shared TimePicker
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
| "Patient logins are not set up yet: add SUPABASE_SECRET_KEY on the server" | Add `SUPABASE_SECRET_KEY` to `.env.local` and restart `npm run dev`, or add it in Vercel and redeploy. The patient is still saved; create the login again from their patient window. |
| A visit was booked but no AI call came | Check that it was booked by the doctor or care team (not the patient app), at least a minute ahead, that the patient's number is on the verified list in Settings, and that the visit wasn't marked Visit done, No-show or Cancelled before the call time. |
| A late-night call moved to 9 AM the next day | A calling-hours window is set on the Bolna agent. Remove it (see [Real AI phone calls with Bolna](#real-ai-phone-calls-with-bolna-optional)). |
| "That time has already passed today" when booking | The chosen time is earlier than now. Pick a time a few minutes ahead. |

## Known limitations and roadmap

- **Per-doctor access.** Roles are in `app_metadata` and patients see only their own record, but every staff account (care team or doctor) can still see and change all clinic data. The next step is to limit doctors to their own patients.
- **Demo-friendly booking.** Visits can be booked at any time of day and the AI agent has no calling-hours limit, so the product can be demoed late at night. A real clinic would bring back clinic hours and a calling window.
- **Patient-app reschedules don't trigger the automatic AI call.** Only bookings made by staff do.
- **Added doctors can't be edited or removed** from the app yet.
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
