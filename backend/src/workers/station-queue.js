/**
 * Per-station cooldown queue for FusionSolar API (rate limit: ~1 req/min per station).
 * Workers pick the next station due for a fetch; no station is requested twice within cooldown.
 */
import pool from '../db/pool.js';

const COOLDOWN_SEC = Number(process.env.FUSIONSOLAR_STATION_COOLDOWN_SEC) || 60;

/**
 * Get the next station code that is due for a real-time KPI fetch (oldest fetched_at or not yet cached).
 */
export async function getNextStationDue() {
  const r = await pool.query(
    `SELECT station_code, fetched_at FROM station_realtime_cache
     ORDER BY fetched_at ASC NULLS FIRST
     LIMIT 100`
  );
  const now = Date.now();
  const cooldownMs = COOLDOWN_SEC * 1000;
  for (const row of r.rows) {
    const fetchedAt = row.fetched_at ? new Date(row.fetched_at).getTime() : 0;
    if (now - fetchedAt >= cooldownMs) return row.station_code;
  }
  return null;
}

/**
 * Get all distinct station codes that have heating rules (so we only poll stations we need).
 */
export async function getStationsWithRules() {
  const r = await pool.query(
    `SELECT DISTINCT station_code FROM heating_rules WHERE station_code IS NOT NULL AND station_code != ''`
  );
  return r.rows.map((row) => row.station_code);
}

/**
 * Ensure cache row exists for station so it can be picked by getNextStationDue.
 */
export async function ensureCacheRow(stationCode) {
  await pool.query(
    `INSERT INTO station_realtime_cache (station_code, data, fetched_at)
     VALUES ($1, '{}', '1970-01-01')
     ON CONFLICT (station_code) DO NOTHING`,
    [stationCode]
  );
}

export async function updateCache(stationCode, data) {
  await pool.query(
    `UPDATE station_realtime_cache SET data = $2, fetched_at = NOW() WHERE station_code = $1`,
    [stationCode, JSON.stringify(data)]
  );
}
