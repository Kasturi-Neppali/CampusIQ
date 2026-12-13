# SmartCampus AI – Intelligent Campus Management System

**Smart Learning. Smarter Campus. Powered by AI.**

A full-stack MERN platform that connects **Admins**, **Faculty** and **Students** for academics, attendance, assignments, examinations and communication. It has a built-in Generative AI layer that runs on Google Gemini's free tier by default, or on Groq, Ollama or Anthropic Claude.

## Features

| Area | Admin | Faculty | Student |
|---|---|---|---|
| Role-based dashboard with charts | Campus stats, 30-day attendance trend, students per department | Course attendance, grading queue | Attendance by course, results, deadlines, shortage alerts |
| Users & departments | Create / edit / deactivate students and faculty, departments and HoDs | View students | – |
| Courses | Create courses, assign faculty, auto-enrol students | Own courses and roster | Enrolled courses |
| Attendance | All courses | Present / Late / Absent roll call, per-course report | Course-wise % with the 75% rule |
| Assignments | All | Post, review, grade | Submit, resubmit until graded, view feedback |
| Exams & results | All | Schedule, enter marks, publish / unpublish | Timetable and published results |
| Announcements | Target by role and department | Post to students | Read |

### Generative AI features

1. **Campus Assistant (streaming chat).** Answers use the signed-in user's live data: courses, deadlines, exams, attendance and announcements.
2. **Student performance insights.** Structured analysis (risk level, strengths, concerns, recommendations) for students, and for faculty viewing a student.
3. **AI question generator.** MCQ, short and long questions with answers, explanations, marks and Bloom's taxonomy level.
4. **AI feedback drafts.** Draft feedback and a suggested mark for a submission. Faculty review and edit before saving.
5. **AI announcement writer.** Turns rough notes into a polished notice.
6. **Personalised study planner.** A day-by-day plan built from upcoming exams, pending work and weak areas.

## Tech stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Recharts, lucide-react
- **Backend:** Node.js, Express, Mongoose (MongoDB), JWT auth, bcrypt, helmet, rate limiting
- **AI:** provider-agnostic service: Google Gemini (free tier, default) or Groq / Ollama through their OpenAI-compatible APIs, or Anthropic Claude via `@anthropic-ai/sdk`; JSON outputs and server-sent-event streaming

## Getting started

Prerequisite: Node.js 20 or later. MongoDB is optional; see below.

```bash
npm run install:all      # installs root, server and client dependencies
npm run dev              # API on :5000, web app on http://localhost:5173
```

Set `MONGODB_URI` in `server/.env` to your MongoDB database (for example `mongodb://127.0.0.1:27017/smartcampus`). If it is empty, the server uses a temporary in-memory database (a one-time 600 MB download) that is **erased on every restart**.

To share one database between several computers, use a free MongoDB Atlas cluster: put its connection string (with `/smartcampus` before the `?`) in `MONGODB_URI` on every computer. `npm run db:copy` copies existing data from the local database (`mongodb://127.0.0.1:27017/smartcampus`) into it; it refuses to overwrite a database that already has users unless you add `-- --force`.

### Registration and roles

Anyone can create an account at **/register** and choose a role:

| Role | What they provide | Notes |
|---|---|---|
| Student | Department, semester, roll number, section | Enrolled automatically in their department's courses for that semester |
| Faculty | Department, designation, employee ID | An admin assigns them to courses |
| Admin | Admin access code | The code is `ADMIN_REGISTRATION_CODE` in `server/.env`. Leave it empty to turn off admin sign-up. |

Admins can also create, edit and deactivate accounts from the Students and Faculty pages.

### Starting data

The app starts with only the department list. There are no sample people, courses or records: everything comes from real registrations and from admins. To load sample data into an **empty** database for testing, run `npm run seed`. It refuses to run if any accounts exist, because it erases the database first.

### Configuration (`server/.env`)

Copy `server/.env.example` to `server/.env`.

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | e.g. `mongodb://127.0.0.1:27017/smartcampus` or a MongoDB Atlas URI. Empty means a temporary in-memory database that is erased on restart. |
| `JWT_SECRET` | A long random string used to sign login tokens |
| `AI_PROVIDER` | `gemini` (free, default), `groq` (free), `ollama` (local), `openai` (any OpenAI-compatible API, with `AI_BASE_URL`) or `anthropic` (Claude, paid) |
| `AI_API_KEY` | Key for that provider. Free Gemini key: https://aistudio.google.com/apikey |
| `AI_MODEL` | Optional. Empty uses the provider default (`gemini-flash-latest` for Gemini). `npm run ai:models` in `server/` lists what your key can use |
| `ADMIN_REGISTRATION_CODE` | Secret code needed to register as Admin. Empty turns off admin sign-up. |
| `CLIENT_URL` | Allowed CORS origin (default `http://localhost:5173`) |


## Project structure

```
server/src
  config/db.js            MongoDB connection (or in-memory fallback)
  models/                 User, Department, Course, Attendance, Assignment, Submission, Exam, Announcement
  middleware/             JWT auth + role guard, error handling
  routes/                 REST API: auth, users, departments, courses, attendance, assignments, exams, announcements, dashboard, ai
  services/ai.js          AI provider layer: text, JSON and streaming helpers
  services/analytics.js   Attendance, results and assignment aggregation
  seed/                   Demo data
client/src
  pages/                  One file per screen
  components/             Layout, UI kit, charts, Markdown renderer
  context/AuthContext.jsx Session state
  lib/                    API client (axios + SSE streaming), formatting, data hook
```

## API overview

All routes are under `/api` and need `Authorization: Bearer <token>`, except login and health.

`POST /auth/register` · `GET /auth/departments` (public) · `POST /auth/login` · `GET/PATCH /auth/me` · `POST /auth/change-password`
`/users` · `/departments` · `/courses` (CRUD, role-scoped)
`GET /attendance/me` · `GET/POST /attendance/course/:id` · `GET /attendance/course/:id/report`
`/assignments` · `POST /assignments/:id/submit` · `PUT /assignments/submissions/:id/grade`
`/exams` · `PUT /exams/:id/results` · `GET /exams/results/me`
`/announcements` · `GET /dashboard`
`POST /ai/chat` (SSE) · `GET /ai/insights/:studentId?` · `POST /ai/quiz` · `POST /ai/feedback/:submissionId` · `POST /ai/announcement` · `POST /ai/study-plan`

## Deploy (Render, free)

The repo includes a `render.yaml` Blueprint: one web service builds the React app and serves it from the Express server, so the whole site runs from one URL.

1. Create a free MongoDB Atlas database and allow access from anywhere (`0.0.0.0/0`). Copy existing data into it with `npm run db:copy` if needed.
2. On https://render.com choose **New → Blueprint**, connect this GitHub repo and apply it.
3. Fill in the secrets it asks for: `MONGODB_URI` (Atlas, with `/smartcampus` before the `?`), `ADMIN_REGISTRATION_CODE` and `AI_API_KEY`. `JWT_SECRET` is generated automatically.
4. Every push to `main` redeploys automatically.

Production mode (`NODE_ENV=production`) refuses to start without `MONGODB_URI`. Free Render services sleep after about 15 minutes idle; the first visit after that takes up to a minute.
