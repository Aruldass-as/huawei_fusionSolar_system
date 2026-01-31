# Huawei FusionSolar Northbound API – Integration Strategy

This document addresses the three critical points for integrating the backend with the Huawei FusionSolar Northbound API to optimize heating based on PV surplus.

---

## 1. Authentication: How do we gain access to the data?

### Prerequisites (FusionSolar Portal)

1. **Create a Northbound API account** (company administrator only):
   - Log in to FusionSolar (e.g. `https://eu5.fusionsolar.huawei.com`).
   - Go to **System → Company Management → Northbound Management**.
   - Click **Add** and configure:
     - **Username**: Must differ from your normal FusionSolar login.
     - **Password**: 8–32 characters.
     - **Associated User**: A company administrator with access to the required plants.
     - **Deadline**: Expiry date (e.g. far in the future).
     - **Basic APIs**: Enable.
   - Scope access to the **company** or to **specific plants** as needed.

2. **User authorization**: Ensure the associated user has the right plants/stations in **System → Company Management → User Management**.

### Programmatic authentication

- **Endpoint**: `POST {baseUrl}/thirdData/login`  
  Example base URL: `https://eu5.fusionsolar.huawei.com` (region-specific).

- **Request body (JSON)**:
  ```json
  {
    "userName": "<Northbound API username>",
    "systemCode": "<Northbound API password>"
  }
  ```

- **Response**: The API returns a **token** and sets **cookies** (including `XSRF-TOKEN`). Our backend:
  1. Calls `login` on startup and/or when the token expires.
  2. Stores the token and forwards it (and, if required, the XSRF cookie) on every Northbound API request.
  3. Handles `failCode` (e.g. 401) by re-logging and retrying.

- **Credentials**: Stored in environment variables (`FUSIONSOLAR_USERNAME`, `FUSIONSOLAR_PASSWORD`) or in a secure store; never in source code.

**Summary**: Access is gained by creating a Northbound API user in the portal and then using `POST /thirdData/login` with that username and password to obtain a token for all subsequent API calls.

---

## 2. Data flow & limits: Monitoring 1,000 customers near real-time without getting blocked

### API constraints

- **Rate limits**: Strict per-station and/or per-user limits (e.g. as low as **1 request per minute per station**).
- **Error**: Exceeding limits returns `failCode` **407** (`ACCESS_FREQUENCY_IS_TOO_HIGH`).
- **Recommendation from Huawei**: Use **separate Northbound API accounts per system** when you need frequent data for many systems.

### Strategy for ~1,000 stations

1. **Single-queue, per-station cooldown**
   - One global queue of “fetch real-time KPI” jobs, one job per station.
   - Each station has a **cooldown** (e.g. 60 seconds). After we request data for station A, we do not request A again until the cooldown has passed.
   - Workers take the next due station from the queue and call the API, then update the station’s “next allowed request” time.
   - With 1 req/min per station, 1,000 stations need **1,000 minutes** per full cycle (~16.7 hours) with a single account. So “near real-time” for 1,000 stations is only achievable by spreading load.

2. **Multiple Northbound API accounts (recommended for scale)**
   - Create several Northbound API users in FusionSolar (e.g. 10–20), each scoped to a subset of plants/stations.
   - Partition stations across accounts (e.g. 50–100 stations per account).
   - Each account has its own token and its own queue/cooldown.
   - With 20 accounts and 50 stations each, 50 stations × 1 req/min = one full cycle per account every 50 minutes; all 1,000 stations refreshed in ~50 minutes.

3. **Caching and semantics of “near real-time”**
   - Store the latest **real-time KPI** per station in our DB (e.g. `station_realtime_cache`).
   - UI and heating logic **always read from this cache**, not directly from the API.
   - Background workers are the **only** process calling the FusionSolar API, respecting cooldowns and account limits.
   - “Near real-time” = as fresh as the rate limit and queue allow (e.g. 1–50 minutes depending on account count and station distribution).

4. **Implementation details in this project**
   - Config: `FUSIONSOLAR_STATION_COOLDOWN_SEC` (default 60), `FUSIONSOLAR_MAX_CONCURRENT` (default 1).
   - A **FusionSolar worker** runs a single-threaded loop (or a small pool with global lock) that:
     - Picks the next station due for a fetch (oldest `fetched_at` or explicit “next request time”).
     - Calls **getStationRealKpi** for that station, updates `station_realtime_cache`.
     - Respects per-station cooldown and global concurrency so we never exceed 1 request per minute per station (or whatever we configure).

**Summary**: We avoid being blocked by (a) a single queue with per-station cooldown, (b) multiple API accounts and station partitioning for scale, and (c) serving all “real-time” data from our own cache, not from live API calls.

---

## 3. Data mapping: Which API endpoint for real-time power generation?

### Endpoint to use: **getStationRealKpi**

- **Purpose**: Real-time KPI for one or more **stations** (plants). This is the correct Northbound API call for current power generation at the station level.

- **Endpoint**: `POST {baseUrl}/thirdData/getStationRealKpi`

- **Request body (JSON)**:
  ```json
  {
    "stationCodes": "<stationCode>"
  }
  ```
  For multiple stations, `stationCodes` can be a comma-separated list (behavior may depend on API version; if only one code is allowed per request, we issue one request per station).

- **Response**: Contains real-time metrics for the station(s). Typical data includes:
  - **Real-time power** (e.g. `real_health_power` or similar field name in kW or W).
  - Other KPIs such as daily yield, CO2, etc.

- **Mapping to our use case**: We take the **current power output** (W or kW) from the response and:
  1. Store it in `station_realtime_cache` with a timestamp.
  2. Use it in heating logic: e.g. “if current PV power ≥ rule’s `power_watts` and within time window and recurrence/one-time date, then enable heating up to `temperature_celsius`”.

### Alternative endpoints (for reference)

- **getDevList**: Lists devices (inverters, etc.) under a station. Useful if we later need device-level data; real-time power is typically at station level via **getStationRealKpi**.
- **getStationRealKpi** remains the primary endpoint for **real-time power generation** at the station level in the Northbound API.

**Summary**: Use **POST /thirdData/getStationRealKpi** with `stationCodes` to get real-time power generation data; map the returned power value into our cache and heating rules (power threshold, time, recurrence, max temperature).
