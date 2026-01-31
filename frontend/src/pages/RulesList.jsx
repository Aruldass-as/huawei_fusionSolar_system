import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getRules, deleteRule } from '../api/rules';
import styles from './RulesList.module.css';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatRecurrence(recurrenceDays, oneTimeDate) {
  if (oneTimeDate) return `Once: ${oneTimeDate}`;
  if (recurrenceDays?.length) {
    const names = recurrenceDays.map((d) => WEEKDAYS[d]).filter(Boolean);
    return names.length ? names.join(', ') : '—';
  }
  return '—';
}

export default function RulesList() {
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getRules();
      setRules(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete rule "${name}"?`)) return;
    try {
      await deleteRule(id);
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      setError(e.message);
    }
  };

  if (loading) return <div className={styles.loading}>Loading rules…</div>;
  if (error) return <div className={styles.error}>Error: {error}</div>;

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <h1>Active heating rules</h1>
        <Link to="/rules/new" className={styles.primaryButton}>
          Add rule
        </Link>
      </div>

      {rules.length === 0 ? (
        <div className={styles.empty}>
          <p>No heating rules yet.</p>
          <Link to="/rules/new">Create your first rule</Link>
        </div>
      ) : (
        <ul className={styles.list}>
          {rules.map((rule) => (
            <li key={rule.id} className={styles.card}>
              <div className={styles.cardHeader}>
                <span className={styles.name}>{rule.name}</span>
                <div className={styles.actions}>
                  <Link to={`/rules/${rule.id}/edit`} className={styles.linkButton}>
                    Edit
                  </Link>
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => handleDelete(rule.id, rule.name)}
                  >
                    Delete
                  </button>
                </div>
              </div>
              <dl className={styles.meta}>
                <div>
                  <dt>Time</dt>
                  <dd>{rule.start_time} – {rule.end_time}</dd>
                </div>
                <div>
                  <dt>Frequency</dt>
                  <dd>{formatRecurrence(rule.recurrence_days, rule.one_time_date)}</dd>
                </div>
                <div>
                  <dt>Power</dt>
                  <dd>{rule.power_watts} W</dd>
                </div>
                <div>
                  <dt>Max temperature</dt>
                  <dd>{rule.temperature_celsius} °C</dd>
                </div>
                {rule.station_code && (
                  <div>
                    <dt>Station</dt>
                    <dd><code>{rule.station_code}</code></dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
