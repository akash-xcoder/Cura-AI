# Cura AI

AI-assisted patient follow-up and care continuity platform for clinics and hospitals. Cura AI tracks three care gaps (missed appointments, pending investigations and overdue follow-ups) and runs a two-stage escalation: a WhatsApp reminder on the due date, then an AI voice call once the patient is overdue. If the patient reports worsening symptoms on the call, the doctor gets a red-flag alert.
 
## Roles 

Switch roles from the top bar.

**Care Team** is the operational hub: KPIs, patient risk breakdown, the AI insights and red-flag feed, call continuity analytics, the patient directory with care-gap filters, new patient registration, and the outreach simulator for WhatsApp reminders and live AI voice calls.

**Doctor** shows urgent red flags, lab reports to review and high-risk overdue follow-ups, plus a weekly appointment calendar (9 AM to 5 PM) with a mini month view and quick-edit popover.

**Patient** is a mobile-framed portal where any patient can confirm a visit, request a reschedule or upload a pending lab report.

All three views share one state (persisted in `localStorage`), so an action in any view updates the others immediately. Use **Reset demo** to restore the 15 starting patients.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Build

```bash
npm run build
```

The production build goes to `dist/`.

## Push to GitHub (manually)

1. On GitHub, create a new empty repository named `Cura-AI` (GitHub doesn't allow spaces, so `Cura AI` becomes `Cura-AI`). Don't add a README or .gitignore there.
2. In this project folder, run:

```bash
git init
git add .
git commit -m "Initial commit: Cura AI care continuity platform"
git branch -M main
git remote add origin https://github.com/<your-username>/Cura-AI.git
git push -u origin main
```

## Deploy on Vercel

Import the GitHub repo on vercel.com. Vercel detects Vite automatically (build command `npm run build`, output directory `dist`).

## Project structure

```
src/
  App.jsx                 Top bar and role switcher
  store/AppContext.jsx    Shared state, reducer, localStorage persistence
  data/seed.js            15 patients, doctors, appointments, alerts, trends
  lib/                    Date helpers, metrics, AI call script + WhatsApp templates
  components/ui.jsx       Badges, modal, drawer, toasts
  care/                   Care team dashboard (overview, analytics, directory,
                          registration, outreach, WhatsApp + AI call simulators)
  doctor/                 Doctor dashboard, weekly calendar, quick patient brief
  patient/                Patient reminders mobile view
```

## Tech

React 18, Vite 5, Recharts, lucide-react. No backend: the WhatsApp and AI voice call flows are simulated for demo purposes.
