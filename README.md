# ⚛️ Portal UI - Task Manager Frontend

This repository contains the full user interface source code for the Task Manager AI system.

## 🛠️ Tech Stack
- **Framework:** React 19
- **Build Tool:** Vite
- **Language:** JavaScript (JSX)
- **Styling:** TailwindCSS v4
- **State Management:** Zustand
- **Data Fetching:** TanStack React Query v5

## ⚡ Quick Start (Local Development)

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Dev Server
```bash
npm run dev
```

The app runs at `http://localhost:3000`. All requests to `/api` and `/ws` are automatically proxied by Vite to the Backend running at `http://localhost:8000`.

## 🚀 CI/CD
GitHub Actions (`.github/workflows/ci.yml`): Lint, Format, Build, the API contract check (every call of the UI exists in the API's OpenAPI) and Security (TruffleHog, CodeQL, OSV-Scanner, zizmor). Once they pass, the Nginx image (static files + reverse proxy to the API) is built for amd64 and arm64 on native runners and published to GHCR.

The production Nginx (`docker/nginx.conf`, `docker/security-headers.conf`) sends a Content-Security-Policy and the usual security headers, rate-limits the sign-in, sign-up and password endpoints per client, and keeps query strings out of its access log.

## License

[MIT](LICENSE) © 2026 Võ Minh Thiện
