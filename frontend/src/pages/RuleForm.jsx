import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getRule, createRule, updateRule } from '../api/rules';
import styles from './RuleForm.module.css';

const WEEKDAYS = [
  { value: 0, label: 'Sun' },
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
];

const defaultForm = {
  name: '',
  start_time: '08:00:00',
  end_time: '17:00:00',
  mode: 'recurrence', // 'recurrence' | 'onetime'
  recurrence_days: [1, 3, 5], // Mon, Wed, Fri
  one_time_date: '',
  power_watts: 2000,
  temperature_celsius: 60,
  station_code: '',
};

function toTimeInputValue(timeStr) {
  if (!timeStr) return '08:00';
  const part = String(timeStr).slice(0, 5);
  return part.length === 5 ? part : '08:00';
}

export default function RuleForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const [form, setForm] = useState(defaultForm);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    getRule(id)
      .then((rule) => {
        if (cancelled) return;
        const mode = rule.one_time_date ? 'onetime' : 'recurrence';
        setForm({
          name: rule.name || '',
          start_time: rule.start_time || defaultForm.start_time,
          end_time: rule.end_time || defaultForm.end_time,
          mode,
          recurrence_days: Array.isArray(rule.recurrence_days) ? rule.recurrence_days : defaultForm.recurrence_days,
          one_time_date: rule.one_time_date || '',
          power_watts: rule.power_watts ?? defaultForm.power_watts,
          temperature_celsius: rule.temperature_celsius ?? defaultForm.temperature_celsius,
          station_code: rule.station_code || '',
        });
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
  };

  const toggleDay = (day) => {
    setForm((prev) => {
      const days = prev.recurrence_days.includes(day)
        ? prev.recurrence_days.filter((d) => d !== day)
        : [...prev.recurrence_days, day].sort((a, b) => a - b);
      return { ...prev, recurrence_days: days };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name || 'Rule',
        start_time: form.start_time.length === 5 ? `${form.start_time}:00` : form.start_time,
        end_time: form.end_time.length === 5 ? `${form.end_time}:00` : form.end_time,
        power_watts: Number(form.power_watts),
        temperature_celsius: Number(form.temperature_celsius),
        station_code: form.station_code || undefined,
      };
      if (form.mode === 'onetime') {
        payload.one_time_date = form.one_time_date || null;
        payload.recurrence_days = null;
      } else {
        payload.recurrence_days = form.recurrence_days.length ? form.recurrence_days : null;
        payload.one_time_date = null;
      }
      if (isEdit) {
        await updateRule(id, payload);
      } else {
        await createRule(payload);
      }
      navigate('/');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className={styles.loading}>Loading rule…</div>;

  return (
    <div className={styles.page}>
      <h1>{isEdit ? 'Edit rule' : 'Add heating rule'}</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        {error && <div className={styles.error}>{error}</div>}

        <div className={styles.field}>
          <label htmlFor="name">Rule name</label>
          <input
            id="name"
            type="text"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            placeholder="e.g. Morning heat"
          />
        </div>

        <fieldset className={styles.section}>
          <legend>Time</legend>
          <div className={styles.row}>
            <div className={styles.field}>
              <label htmlFor="start_time">Start time</label>
              <input
                id="start_time"
                type="time"
                value={toTimeInputValue(form.start_time)}
                onChange={(e) => update('start_time', e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="end_time">End time</label>
              <input
                id="end_time"
                type="time"
                value={toTimeInputValue(form.end_time)}
                onChange={(e) => update('end_time', e.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend>Frequency</legend>
          <div className={styles.radioGroup}>
            <label className={styles.radio}>
              <input
                type="radio"
                name="mode"
                checked={form.mode === 'recurrence'}
                onChange={() => update('mode', 'recurrence')}
              />
              Recurrence (weekdays)
            </label>
            <label className={styles.radio}>
              <input
                type="radio"
                name="mode"
                checked={form.mode === 'onetime'}
                onChange={() => update('mode', 'onetime')}
              />
              One-time date
            </label>
          </div>
          {form.mode === 'recurrence' && (
            <div className={styles.weekdays}>
              {WEEKDAYS.map(({ value, label }) => (
                <label key={value} className={styles.dayChip}>
                  <input
                    type="checkbox"
                    checked={form.recurrence_days.includes(value)}
                    onChange={() => toggleDay(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
          )}
          {form.mode === 'onetime' && (
            <div className={styles.field}>
              <label htmlFor="one_time_date">Date</label>
              <input
                id="one_time_date"
                type="date"
                value={form.one_time_date}
                onChange={(e) => update('one_time_date', e.target.value)}
              />
            </div>
          )}
        </fieldset>

        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor="power_watts">Power threshold (Watts)</label>
            <input
              id="power_watts"
              type="number"
              min={0}
              step={100}
              value={form.power_watts}
              onChange={(e) => update('power_watts', e.target.value)}
              placeholder="2000"
            />
            <span className={styles.hint}>Heat when PV surplus ≥ this value</span>
          </div>
          <div className={styles.field}>
            <label htmlFor="temperature_celsius">Max target temperature (°C)</label>
            <input
              id="temperature_celsius"
              type="number"
              min={0}
              max={100}
              step={0.5}
              value={form.temperature_celsius}
              onChange={(e) => update('temperature_celsius', e.target.value)}
              placeholder="60"
            />
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor="station_code">Station code (optional)</label>
          <input
            id="station_code"
            type="text"
            value={form.station_code}
            onChange={(e) => update('station_code', e.target.value)}
            placeholder="FusionSolar station code"
          />
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.cancel} onClick={() => navigate('/')}>
            Cancel
          </button>
          <button type="submit" className={styles.submit} disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Update rule' : 'Create rule'}
          </button>
        </div>
      </form>
    </div>
  );
}
