# AWS Route 53 Clone

This is a full-stack recreation of the AWS Route 53 management console.

The project focuses on recreating the original Route 53 interface, user experience and core management workflows, backed by a functional REST API and persistent database.

It just simulates DNS management worklfow rather than performing actual DNS resolution.

## Live Demo

- **Application:** [route53-tau.vercel.app](https://route53-tau.vercel.app/)
- **API Documentation:** [Swagger UI](https://route53-production-7784be4f.up.railway.app/docs)

Create an account to explore the application. Each account has its own hosted zones and DNS records.

This is an independent educational project. Please use a password unique to this application.

## Features

- Account registration, login, logout and persistent sessions.
- Hosted Zone creation, viewing, editing and deletion.
- DNS Record CRUD with support for 17 record types and multiple routing policies.
- Automatic creation of default NS and SOA records as
- Record protection, alias configuration and batch record creation.
- Hosted Zone tags and tier-based Change History.
- Search, filtering, pagination and contextual details panels.
- Account-level resource isolation.
- Route 53-inspired console layout using the Cloudscape Design System.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, React, TypeScript |
| UI | Cloudscape Design System, CSS Modules |
| Backend | FastAPI, Python |
| ORM | SQLAlchemy |
| Validation | Pydantic |
| Database | SQLite |
| Authentication | Signed cookie sessions, PBKDF2 password hashing |
| Deployment | Vercel, Railway |

## Architecture

```mermaid
flowchart TD
    A["User / Browser"] --> B["Next.js - Vercel"]
    B -->|API Requests| C["FastAPI - Railway"]
    C --> D["Routers"]
    D --> E["Services"]
    E --> F["SQLAlchemy"]
    F --> G[("SQLite")]
```

The frontend handles the console interface, forms and user interactions. The backend handles authentication, input validation, and database operations.

In production, API requests are forwarded through Next.js rewrites to the Railway backend, allowing session cookies to work through the same origin.

The backend follows a feature-based structure, separating routes, services, schemas and database models.

## Database Schema

The application uses five relational tables.

```mermaid
flowchart TD
    U["Users"]
    H["Hosted Zones"]
    R["DNS Records"]
    T["Hosted Zone Tags"]
    C["Change History"]

    U -->|1:N| H
    H -->|1:N| R
    H -->|1:N| T
    H -->|1:N| C
    U -->|1:N| C
```

| Table | Key fields |
|---|---|
| `users` | ID, account ID, account name, email, password hash, account metadata |
| `hosted_zones` | ID, user ID, domain name, zone type, tier, description |
| `dns_records` | ID, hosted zone ID, record name, type, values, TTL, routing configuration, protection |
| `hosted_zone_tags` | ID, hosted zone ID, key, value |
| `change_history` | ID, hosted zone ID, user ID, change information, snapshots |

Foreign key relationships maintain data integrity. Deleting a hosted zone also removes its associated records, tags and history.

SQLite is stored on a persistent Railway volume, allowing application data to survive backend redeployments.

## Running Locally

### Prerequisites

- Node.js 22 or later
- Python 3.12 or later
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/saatvikix/route53.git
cd route53
```

### 2. Start the backend

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

**Windows (PowerShell)**

```powershell
.venv\Scripts\Activate.ps1
```

**macOS / Linux**

```bash
source .venv/bin/activate
```

Install dependencies and start the server:

```bash
pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

The backend runs at `http://localhost:8000`.

The SQLite database and required tables are created automatically on startup.

### 3. Start the frontend

Open a separate terminal from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Environment Variables

Local development works with the default configuration. The following variables can be configured when needed.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Frontend API base URL |
| `BACKEND_URL` | Backend URL used by the production API proxy |
| `DATABASE_URL` | SQLite database location |
| `SESSION_SECRET` | Session cookie signing secret |
| `SESSION_COOKIE_SECURE` | Enables HTTPS-only cookies |
| `FRONTEND_ORIGINS` | Allowed frontend origins |

The production deployment uses a private session secret, secure cookies and a persistent SQLite database.

## API Overview

All application endpoints are available under `/api`.

| Resource | Endpoint | Methods |
|---|---|---|
| Registration | `/api/auth/signup` | POST |
| Login / Logout | `/api/auth/login`, `/api/auth/logout` | POST |
| Current user | `/api/auth/me` | GET |
| Hosted Zones | `/api/zones` | GET, POST |
| Individual Hosted Zone | `/api/zones/{zone_id}` | GET, PATCH, DELETE |
| DNS Records | `/api/zones/{zone_id}/records` | GET, POST |
| Individual Record | `/api/zones/{zone_id}/records/{record_id}` | GET, PATCH, DELETE |
| Batch Records | `/api/zones/{zone_id}/records/batch` | POST |
| Record Protection | `/api/zones/{zone_id}/records/{record_id}/protection` | PATCH |
| Tags | `/api/zones/{zone_id}/tags` | GET, POST |
| Individual Tag | `/api/zones/{zone_id}/tags/{tag_id}` | PATCH, DELETE |
| Change History | `/api/zones/{zone_id}/changes` | GET |

Interactive API documentation is available at `/docs` on the backend.

## Project Structure

```text
route53/
├── frontend/
│   ├── app/
│   ├── components/
│   ├── features/
│   ├── lib/
│   └── public/
│
├── backend/
│   ├── app/
│   │   ├── core/
│   │   ├── modules/
│   │   └── main.py
│   ├── tests/
│   └── requirements.txt
│
└── README.md
```

## Testing

The backend includes **59 passing automated tests** covering authentication, account isolation, database relationships, validation, Hosted Zone and DNS Record operations, record protection and Change History.

Run the backend tests from the `backend` directory:

```bash
python -m unittest discover -s tests -v
```

Run the frontend checks from the `frontend` directory:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The deployed application was also manually tested for authentication, CRUD operations and database persistence across backend redeployments.

## Scope and Limitations

- The application does not perform actual DNS resolution or domain registration.
- AWS account details, billing credits and related services are simulated.
- Routing policies and alias configurations are stored and validated but do not route real network traffic.
- Traffic Policies, Health Checks, Resolver and other secondary AWS services are represented by placeholders.
- Authentication is designed for the scope of an educational application, not as a replacement for AWS IAM.
- The application uses free hosting plans, so an initial request after inactivity may take longer.

---

Built by [Saatvik Dutta](https://github.com/saatvikix) as part of the Scaler SDE Fullstack Assignment.