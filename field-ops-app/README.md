# Field Ops App

Web-based field operations tool for construction, industrial, and facilities teams.

## Features

- **Field Documentation** — Track drawings, specs, RFIs, and submittals with status and revision control
- **Daily Reports** — SOD/EOD reports with voice-to-text transcription and photo attachments
- **Time Cards** — Log and approve worker hours (regular/OT/DT) with cost codes
- **Safety Management** — Toolbox talks and safety reports (observations, near-misses, incidents, inspections)
- **Resource Requests** — Submit and track labor, equipment, and material requests with priority and approval workflow
- **Role-Based Access** — Field Worker → Foreman → Superintendent → PM hierarchy

## Stack

- **Frontend**: React 18, Vite, Tailwind CSS, React Router
- **Backend**: Node.js, Express, JWT auth
- **Database**: PostgreSQL

## Getting Started

### 1. Database

```bash
createdb field_ops
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET
npm install
npm run dev
```

The server starts on `http://localhost:4000`. On first start, the schema is auto-applied.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

The app opens on `http://localhost:5173`. API calls are proxied to the backend.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Register a user |
| POST | `/api/auth/login` | Login → JWT |
| GET/POST | `/api/projects` | Projects |
| GET/POST/PUT/DELETE | `/api/documents` | Drawings, specs, RFIs, submittals |
| GET/POST/PUT | `/api/reports` | Daily SOD/EOD reports |
| POST | `/api/reports/:id/media` | Attach photo/video to report |
| GET/POST/PUT/DELETE | `/api/timecards` | Time cards |
| GET/POST | `/api/safety/talks` | Toolbox talks |
| GET/POST/PUT | `/api/safety/reports` | Safety reports/incidents |
| GET/POST/PUT | `/api/resources` | Resource requests |

## Roles & Permissions

| Role | Can Submit | Can Approve | Can Admin |
|------|-----------|-------------|-----------|
| field_worker | Time cards, reports | — | — |
| foreman | All field items | Time cards | — |
| superintendent | All field items | Reports, resources | — |
| pm | All field items | All | — |
| admin | All | All | All |
