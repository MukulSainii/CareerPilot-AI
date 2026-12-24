# AI-Powered Naukri Job Application Agent

A full-stack modular monolith for discovering jobs, analyzing job descriptions against your resume using Spring AI, preparing tailored factual resumes, and managing applications with **mandatory human approval before submission**.

> **Core Safety Rule:** The system never blindly applies to jobs. Every application requires explicit human approval tied to that specific application and version, enforced on the backend.

---

## Architecture

```
React Frontend (Vite + MUI, :5173)
        |
        | REST APIs (/api/*)
        v
Spring Boot 4.2.1 Backend (Java 21, :8080)
        |--- Job Search Module
        |--- Job Analysis Module
        |--- Resume Management Module
        |--- Resume Matching Module
        |--- AI Integration Module (Spring AI 2.1.1)
        |--- Application Preparation Module
        |--- Approval Module
        |--- Application Tracking Module
        |
        v
MySQL 8.x (Flyway-managed schema)
```

---

## Project Structure

```
naukri-job-agent/
├── backend/
│   ├── .mvn/wrapper/maven-wrapper.properties
│   ├── mvnw / mvnw.cmd
│   ├── pom.xml
│   └── src/
│       ├── main/
│       │   ├── java/com/jobagent/
│       │   │   ├── JobAgentApplication.java
│       │   │   ├── config/
│       │   │   │   └── WebConfig.java
│       │   │   ├── controller/
│       │   │   │   └── HealthController.java
│       │   │   └── dto/
│       │   │       └── HealthResponse.java
│       │   └── resources/
│       │       ├── application.properties
│       │       └── db/migration/
│       │           └── V1__phase1_baseline.sql
│       └── test/
│           ├── java/com/jobagent/
│           │   ├── JobAgentApplicationTests.java
│           │   └── controller/
│           │       └── HealthControllerTest.java
│           └── resources/
│               └── application-test.properties
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── index.css
│       ├── main.jsx
│       ├── components/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       │   ├── api.js
│       │   └── healthService.js
│       └── test/
│           ├── setup.js
│           └── App.test.jsx
├── documents/
│   ├── original-resumes/
│   └── generated-resumes/
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Verified Dependency Versions

| Component | Version | Notes |
|---|---|---|
| Java | 21.0.12.1 LTS | System JDK 21 |
| Spring Boot | 4.2.1 | Modular starters (`webmvc`, `flyway`, `data-jpa-test`, `webmvc-test`) |
| Spring AI BOM | 2.1.1 | Compatible with Spring Boot 4.x |
| Flyway | 12.11.0 | Managed by Spring Boot 4.2.1 (`spring-boot-starter-flyway`, `flyway-mysql`) |
| MySQL Connector/J | 26.10.0 | Managed by Spring Boot 4.2.1 |
| Hibernate | 7.4.18.Final | Managed by Spring Boot 4.2.1 |
| Jackson | 3.1.9 | Managed by Spring Boot 4.2.1 (`tools.jackson.*`) |
| Apache PDFBox | 3.0.8 | PDF resume text extraction |
| Apache POI (`poi-ooxml`) | 5.5.1 | DOCX resume text extraction |
| Playwright for Java | 1.66.1 | Permitted browser automation (disabled by default; manual login only) |
| React / React DOM | 19.3.1 | Frontend UI |
| Vite | 8.4.6 | Frontend bundler & dev server |
| Material UI | 9.6.0 | UI component library (Grid `size` API, `sx` Stack layout props) |
| Vitest | 5.1.2 | Frontend test runner |
| Axios | 1.8.4 | HTTP client |

---

## Prerequisites

1. **Java 21 JDK** (ensure `JAVA_HOME` points to JDK 21, not JDK 20)
2. **MySQL 8.x** (local installation or Docker via `docker-compose.yml`)
3. **Node.js 20+** and **npm**
4. **Maven** (or use included `./mvnw` / `mvnw.cmd`)

---

## Environment Variables

Copy `.env.example` to `.env` (or export variables in your shell):

```bash
SERVER_PORT=8080
DB_HOST=localhost
DB_PORT=3306
DB_NAME=naukri_job_agent
DB_USERNAME=root
DB_PASSWORD=your_mysql_password
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
SPRING_AI_OPENAI_API_KEY=your_api_key   # Used starting Phase 5
```

Never commit actual passwords or API keys.

---

## MySQL 8.x Setup

### Option A: Local MySQL 8.x

```sql
CREATE DATABASE IF NOT EXISTS naukri_job_agent
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### Option B: Docker Compose

```bash
cd naukri-job-agent
docker compose up -d
```

---

## Running the Application

### 1. Start the Backend (`http://localhost:8080`)

```powershell
cd naukri-job-agent\backend
$env:DB_PASSWORD="your_mysql_password"
.\mvnw.cmd spring-boot:run
```

Verify health endpoint:

```
GET http://localhost:8080/api/health
```

### 2. Start the Frontend (`http://localhost:5173`)

```powershell
cd naukri-job-agent\frontend
npm install
npm run dev
```

Vite proxies `/api/*` requests to `http://localhost:8080`.

---

## Running Tests

### Backend Tests (uses H2 in MySQL compatibility mode)

```powershell
cd naukri-job-agent\backend
.\mvnw.cmd test
```

### Frontend Tests

```powershell
cd naukri-job-agent\frontend
npm test
```

---

## API Documentation (Phases 1–4)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Returns backend service status, version, database connectivity, and timestamp |
| `POST` | `/api/resumes/upload` | Uploads a PDF or DOCX resume (max 5 MB, magic-byte validated), stores unmodified original, extracts structured sections |
| `GET` | `/api/resumes` | Lists all uploaded resumes with version numbers and parsed data |
| `GET` | `/api/resumes/{id}` | Retrieves a specific resume's metadata, extracted text, and parsed sections |
| `GET` | `/api/resumes/{id}/download` | Safely downloads the stored resume file |
| `POST` | `/api/resumes/{id}/customize` | Generates a factual ATS-optimized PDF or DOCX resume for a suitable job (score >= minimum threshold) while preserving the original |
| `GET` | `/api/jobs` | Lists jobs with optional `title`, `company`, `location`, `experience`, and `source` filters |
| `POST` | `/api/jobs/import` | Manually imports a job listing via URL and/or pasted description (duplicate-protected, returns `409 Conflict` on duplicate) |
| `POST` | `/api/jobs/search` | Searches Naukri via permitted Playwright browser session when enabled; otherwise returns a structured manual fallback |
| `GET` | `/api/jobs/{id}` | Retrieves full job details and preference-matched skills |
| `POST` | `/api/jobs/{id}/analyze` | Analyzes a job against a resume using Spring AI (with validated JSON + deterministic 40/25/20/10/5 scoring and safe fallback when no API key is configured) |
| `GET` | `/api/jobs/{id}/analysis` | Retrieves the latest saved analysis for a job |
| `GET` | `/api/analyses` | Lists all saved job analyses |
| `POST` | `/api/applications/prepare` | Prepares a reviewable application preview from verified profile/resume data (flags missing fields; never submits) |
| `GET` | `/api/applications` | Lists all prepared and submitted applications |
| `GET` | `/api/applications/pending` | Lists applications awaiting human approval |
| `GET` | `/api/applications/{id}` | Retrieves a specific application preview |
| `POST` | `/api/applications/{id}/approve` | Explicitly approves a specific application and version (bound to job & version) |
| `POST` | `/api/applications/{id}/reject` | Explicitly rejects an application (prevents submission) |
| `POST` | `/api/applications/{id}/submit` | Enforces pessimistic lock + version-bound approval record check; blocks unapproved, rejected, cross-job, and duplicate submissions |
| `GET` | `/api/applications/{id}/audit-logs` | Returns the immutable chronological audit log for an application |
| `GET` | `/api/applications/export` | Exports tracked applications as a formula-safe CSV file |
| `GET` | `/api/dashboard/summary` | Returns live dashboard statistics (total jobs, matching, shortlisted, pending, submitted, resumes) |
| `GET` | `/api/preferences` | Retrieves current user job-search and matching preferences |
| `PUT` | `/api/preferences` | Updates user preferences with validation |

---

## Database Design (Phase 2)

Schema is strictly managed by Flyway (`spring.jpa.hibernate.ddl-auto=validate`):

| Migration | Purpose |
|---|---|
| `V1__phase1_baseline.sql` | Baseline verification migration |
| `V2__create_core_tables.sql` | Creates all 8 core tables with PKs, FKs, unique constraints, CHECK constraints, and indexes |
| `V3__seed_default_user_and_preferences.sql` | Seeds the default candidate user and initial job preferences |

**Tables:** `users`, `user_preferences`, `resumes`, `jobs`, `job_analyses`, `applications`, `application_approvals`, `application_audit_logs`.

**Variable list storage strategy:** Consistently uses MySQL 8.x native `JSON` columns mapped via Hibernate 6 `@JdbcTypeCode(SqlTypes.JSON)` for `user_preferences` (`target_roles`, `skills`, `preferred_locations`) and `job_analyses` (`matching_skills`, `missing_skills`). Resume binary files are stored outside the database under `documents/`.

---

## Implementation Progress

- [x] **Phase 1:** Project initialization, Spring Boot 3.5.16 + Java 21 + MySQL + Flyway, React Vite + MUI frontend, `/api/health` endpoint
- [x] **Phase 2:** Database schema, Flyway migrations (`V2`, `V3`), 8 JPA entities, 4 enums, 8 repositories, CRUD & constraint tests
- [x] **Phase 3:** Resume management (PDFBox 3.0.8 + POI 5.5.1 parsing, upload/list/get/download APIs, security validation, React upload UI)
- [x] **Phase 4:** Job management (creation, manual URL/JD import, duplicate prevention, permitted Playwright Java search with manual fallback, React Jobs UI)
- [x] **Phase 5:** Spring AI 2.1.1 integration (`ChatClient`, prompt-injection-safe templates, strict JSON validation, deterministic 40/25/20/10/5 match scoring, safe fallback, React analysis modal)
- [x] **Phase 6:** Factual resume customization (ATS PDF/DOCX generation in `documents/generated-resumes/`, original preservation, side-by-side comparison & download UI)
- [x] **Phase 7:** Application preparation (Flyway `V4` form snapshot, verified profile mapping, missing-field detection, `PENDING_APPROVAL` queue UI)
- [x] **Phase 8:** Explicit human approval workflow (version-bound approve/reject/submit APIs, pessimistic locking, cross-job/duplicate/rejected/unapproved enforcement, audit logs, review UI)
- [x] **Phase 9:** Application tracker, live dashboard KPI stats, formula-safe CSV export, filtering & Preferences UI/API
- [x] **Phase 10:** End-to-end integration test (`FullWorkflowEndToEndTest`), frontend page tests, `clean package` verification, and final documentation

---

## Sample Job Import Payload (`POST /api/jobs/import`)

```json
{
  "title": "Java Full Stack Developer",
  "companyName": "Orbit Software",
  "location": "Pune",
  "experienceMin": 3,
  "experienceMax": 5,
  "salaryMin": 1400000,
  "salaryMax": 2200000,
  "jobDescription": "Seeking Java, Spring Boot, Microservices, React, and MySQL developer for REST API services.",
  "jobUrl": "https://www.naukri.com/job-listings-orbit-software-5566778899",
  "postedDate": "2026-12-23"
}
```

---

## Troubleshooting

- **JDK mismatch (`invalid target release: 21`)**: Verify `java -version` shows JDK 21 and `JAVA_HOME` points to your JDK 21 installation.
- **MySQL connection refused**: Confirm MySQL 8.x service is running on port `3306` and `DB_USERNAME` / `DB_PASSWORD` match your instance.
- **Frontend shows "Backend unreachable"**: Ensure the Spring Boot backend is running on port `8080` and `CORS_ALLOWED_ORIGINS` includes `http://localhost:5173`.
