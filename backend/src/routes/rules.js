import { Router } from 'express';
import pool from '../db/pool.js';

const router = Router();

/** List heating rules (optionally by station_code) */
router.get('/', async (req, res) => {
  try {
    const { station_code: stationCode } = req.query;
    let query = `
      SELECT id, name, start_time, end_time, recurrence_days, one_time_date,
             power_watts, temperature_celsius, station_code, created_at, updated_at
      FROM heating_rules
    `;
    const params = [];
    if (stationCode) {
      params.push(stationCode);
      query += ` WHERE station_code = $1`;
    }
    query += ` ORDER BY updated_at DESC`;
    const r = await pool.query(query, params);
    const rows = r.rows.map((row) => ({
      ...row,
      start_time: row.start_time?.toString().slice(0, 8),
      end_time: row.end_time?.toString().slice(0, 8),
      recurrence_days: row.recurrence_days || [],
      one_time_date: row.one_time_date?.toISOString().slice(0, 10) ?? null,
    }));
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Get one rule */
router.get('/:id', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT id, name, start_time, end_time, recurrence_days, one_time_date,
              power_watts, temperature_celsius, station_code, created_at, updated_at
       FROM heating_rules WHERE id = $1`,
      [req.params.id]
    );
    const row = r.rows[0];
    if (!row) return res.status(404).json({ error: 'Rule not found' });
    res.json({
      ...row,
      start_time: row.start_time?.toString().slice(0, 8),
      end_time: row.end_time?.toString().slice(0, 8),
      recurrence_days: row.recurrence_days || [],
      one_time_date: row.one_time_date?.toISOString().slice(0, 10) ?? null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Create rule */
router.post('/', async (req, res) => {
  try {
    const {
      name = 'Rule',
      start_time,
      end_time,
      recurrence_days,
      one_time_date,
      power_watts,
      temperature_celsius,
      station_code,
    } = req.body;
    if (
      start_time == null ||
      end_time == null ||
      power_watts == null ||
      temperature_celsius == null
    ) {
      return res.status(400).json({
        error: 'start_time, end_time, power_watts, temperature_celsius are required',
      });
    }
    const hasRecurrence = Array.isArray(recurrence_days) && recurrence_days.length > 0;
    const hasOneTime = one_time_date != null && one_time_date !== '';
    if (!hasRecurrence && !hasOneTime) {
      return res.status(400).json({
        error: 'Either recurrence_days (e.g. [1,3,5] for Mon,Wed,Fri) or one_time_date is required',
      });
    }
    const r = await pool.query(
      `INSERT INTO heating_rules (name, start_time, end_time, recurrence_days, one_time_date, power_watts, temperature_celsius, station_code)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, name, start_time, end_time, recurrence_days, one_time_date, power_watts, temperature_celsius, station_code, created_at, updated_at`,
      [
        name,
        start_time,
        end_time,
        hasRecurrence ? recurrence_days : null,
        hasOneTime ? one_time_date : null,
        Number(power_watts),
        Number(temperature_celsius),
        station_code || null,
      ]
    );
    const row = r.rows[0];
    res.status(201).json({
      ...row,
      start_time: row.start_time?.toString().slice(0, 8),
      end_time: row.end_time?.toString().slice(0, 8),
      recurrence_days: row.recurrence_days || [],
      one_time_date: row.one_time_date?.toISOString().slice(0, 10) ?? null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Update rule */
router.put('/:id', async (req, res) => {
  try {
    const {
      name,
      start_time,
      end_time,
      recurrence_days,
      one_time_date,
      power_watts,
      temperature_celsius,
      station_code,
    } = req.body;
    const updates = [];
    const values = [];
    let i = 1;
    if (name !== undefined) {
      updates.push(`name = $${i++}`);
      values.push(name);
    }
    if (start_time !== undefined) {
      updates.push(`start_time = $${i++}`);
      values.push(start_time);
    }
    if (end_time !== undefined) {
      updates.push(`end_time = $${i++}`);
      values.push(end_time);
    }
    if (recurrence_days !== undefined) {
      updates.push(`recurrence_days = $${i++}`);
      values.push(Array.isArray(recurrence_days) && recurrence_days.length > 0 ? recurrence_days : null);
    }
    if (one_time_date !== undefined) {
      updates.push(`one_time_date = $${i++}`);
      values.push(one_time_date === '' ? null : one_time_date);
    }
    if (power_watts !== undefined) {
      updates.push(`power_watts = $${i++}`);
      values.push(Number(power_watts));
    }
    if (temperature_celsius !== undefined) {
      updates.push(`temperature_celsius = $${i++}`);
      values.push(Number(temperature_celsius));
    }
    if (station_code !== undefined) {
      updates.push(`station_code = $${i++}`);
      values.push(station_code || null);
    }
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    values.push(req.params.id);
    const r = await pool.query(
      `UPDATE heating_rules SET ${updates.join(', ')} WHERE id = $${i}
       RETURNING id, name, start_time, end_time, recurrence_days, one_time_date, power_watts, temperature_celsius, station_code, created_at, updated_at`,
      values
    );
    const row = r.rows[0];
    if (!row) return res.status(404).json({ error: 'Rule not found' });
    res.json({
      ...row,
      start_time: row.start_time?.toString().slice(0, 8),
      end_time: row.end_time?.toString().slice(0, 8),
      recurrence_days: row.recurrence_days || [],
      one_time_date: row.one_time_date?.toISOString().slice(0, 10) ?? null,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/** Delete rule */
router.delete('/:id', async (req, res) => {
  try {
    const r = await pool.query('DELETE FROM heating_rules WHERE id = $1 RETURNING id', [
      req.params.id,
    ]);
    if (r.rowCount === 0) return res.status(404).json({ error: 'Rule not found' });
    res.status(204).send();
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
