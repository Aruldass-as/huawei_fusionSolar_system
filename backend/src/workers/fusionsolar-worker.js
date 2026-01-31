/**
 * Background worker: fetches real-time KPI from FusionSolar per station with cooldown.
 * Run as: node src/workers/fusionsolar-worker.js
 * See INTEGRATION_STRATEGY.md for rate limits and scaling (multiple accounts).
 */
import 'dotenv/config';
import FusionSolarClient from '../services/fusionsolar-client.js';
import pool from '../db/pool.js';
import {
  getNextStationDue,
  getStationsWithRules,
  ensureCacheRow,
  updateCache,
} from './station-queue.js';

const POLL_MS = 5000;
const MAX_CONCURRENT = Number(process.env.FUSIONSOLAR_MAX_CONCURRENT) || 1;
let busy = false;

async function runOne(client) {
  const stationCode = await getNextStationDue();
  if (!stationCode) return false;
  try {
    const list = await client.getStationRealKpi(stationCode);
    const data = Array.isArray(list) ? list[0] ?? {} : list;
    await updateCache(stationCode, data);
    return true;
  } catch (e) {
    if (e.failCode === 407) {
      console.warn('Rate limit (407); backing off');
      await new Promise((r) => setTimeout(r, 60000));
    } else {
      console.error('FusionSolar fetch error for', stationCode, e.message);
    }
    return true; // still consumed a slot
  }
}

async function loop() {
  if (busy) return;
  busy = true;
  const client = new FusionSolarClient();
  try {
    await client.login();
    const stations = await getStationsWithRules();
    for (const sc of stations) await ensureCacheRow(sc);
    let ran = false;
    for (let i = 0; i < MAX_CONCURRENT; i++) {
      const ok = await runOne(client);
      if (ok) ran = true;
    }
    if (!ran) {
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  } catch (e) {
    console.error('Worker error', e.message);
  } finally {
    busy = false;
  }
  setTimeout(loop, POLL_MS);
}

async function main() {
  await pool.query('SELECT 1');
  console.log('FusionSolar worker started (per-station cooldown, rate-limited).');
  loop();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
