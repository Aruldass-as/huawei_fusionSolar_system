import { Router } from 'express';
import pool from '../db/pool.js';

const router = Router();

/** Get cached real-time data for a station (for UI) */
router.get('/station/:stationCode', async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT data, fetched_at FROM station_realtime_cache WHERE station_code = $1',
      [req.params.stationCode]
    );
    const row = r.rows[0];
    if (!row) return res.status(404).json({ error: 'No cached data for this station' });
    res.json({ data: row.data, fetched_at: row.fetched_at });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
