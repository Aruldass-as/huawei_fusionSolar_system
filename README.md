# PV Heating Rules – Huawei FusionSolar Integration

Web app to define heating rules based on PV (solar) surplus from **Huawei FusionSolar** systems: start heating when solar production is high (time window, recurrence, power threshold, max temperature).

- **Frontend**: React (Vite) – list rules, add/edit rules (time, frequency, power, temperature).
- **Backend**: Node.js (Express) – REST API, PostgreSQL, Huawei FusionSolar Northbound API integration.
- **Database**: PostgreSQL – heating rules and real-time KPI cache.

## Integration strategy (Huawei FusionSolar)

See **[docs/INTEGRATION_STRATEGY.md](docs/INTEGRATION_STRATEGY.md)** for:

1. **Authentication** – Northbound API account, login endpoint, token usage.
2. **Data flow & rate limits** – How to monitor many stations (e.g. 1,000) near real-time without getting blocked (per-station cooldown, multiple API accounts).
3. **Data mapping** – Endpoint **getStationRealKpi** for real-time power generation.

## Quick start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- (Optional) Huawei FusionSolar Northbound API account

### 1. Database

Create a database and run migrations:

```bash
createdb fusionsolar_heating
cd backend
cp .env.example .env
# Edit .env: set DATABASE_URL and optionally FUSIONSOLAR_* variables
npm install
npm run db:migrate
```

### 2. Backend

```bash
cd backend
npm run dev
```

API: `http://localhost:4000`. Endpoints: `GET/POST /api/rules`, `GET/PUT/DELETE /api/rules/:id`, `GET /api/cache/station/:stationCode`, `GET /api/health`.

### 3. FusionSolar worker (optional)

Runs in a separate process; fetches real-time KPI per station with cooldown (rate limit):

```bash
cd backend
npm run worker
```

Requires `FUSIONSOLAR_USERNAME`, `FUSIONSOLAR_PASSWORD`, and at least one heating rule with a `station_code`. See [docs/INTEGRATION_STRATEGY.md](docs/INTEGRATION_STRATEGY.md).

### 4. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: `http://localhost:3000`. Proxy to backend: `/api` → `http://localhost:4000`.

## Project layout

```
backend/
  src/
    index.js           # Express app
    db/
      pool.js
      schema.sql
      migrate.js
    routes/
      rules.js         # CRUD heating rules
      cache.js         # Cached station real-time data
    services/
      fusionsolar-client.js   # Login + getStationRealKpi
    workers/
      station-queue.js       # Per-station cooldown queue
      fusionsolar-worker.js  # Background fetcher
frontend/
  src/
    App.jsx
    api/rules.js
    components/Layout.jsx
    pages/
      RulesList.jsx    # List active rules
      RuleForm.jsx     # Add/Edit rule (time, frequency, power, temperature)
docs/
  INTEGRATION_STRATEGY.md
```

## Heating rule parameters (UI)

- **Time**: Start time, End time.
- **Frequency**: Recurrence (e.g. Mon, Wed, Fri) **or** a specific one-time date.
- **Power**: Fixed threshold in Watts (e.g. 2000 W) – heat when PV surplus ≥ this.
- **Temperature**: Maximum target temperature (e.g. 60 °C).
- **Station code** (optional): FusionSolar station code for this rule.

## Environment (backend)

| Variable | Description |
|----------|-------------|
| `PORT` | Server port (default 4000). |
| `DATABASE_URL` | PostgreSQL connection string. |
| `FUSIONSOLAR_BASE_URL` | API base (e.g. `https://eu5.fusionsolar.huawei.com`). |
| `FUSIONSOLAR_USERNAME` | Northbound API username. |
| `FUSIONSOLAR_PASSWORD` | Northbound API password. |
| `FUSIONSOLAR_STATION_COOLDOWN_SEC` | Min seconds between requests per station (default 60). |
| `FUSIONSOLAR_MAX_CONCURRENT` | Max concurrent API requests (default 1). |

## License

MIT.
