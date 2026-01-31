-- Heating rules: when to heat based on PV surplus
CREATE TABLE IF NOT EXISTS heating_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL DEFAULT 'Rule',
  -- Time window
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  -- Recurrence: comma-separated weekday numbers 0=Sun, 1=Mon, ... 6=Sat; NULL = use one_time_date
  recurrence_days INTEGER[],
  -- One-time date (optional); when set, rule runs only on this date
  one_time_date DATE,
  -- Power threshold: heat when PV surplus >= this (Watts)
  power_watts INTEGER NOT NULL CHECK (power_watts >= 0),
  -- Max target temperature (°C)
  temperature_celsius NUMERIC(4,1) NOT NULL CHECK (temperature_celsius >= 0 AND temperature_celsius <= 100),
  -- Customer/station link (FusionSolar station code)
  station_code VARCHAR(64),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT recurrence_or_onetime CHECK (
    (recurrence_days IS NOT NULL AND array_length(recurrence_days, 1) > 0) OR
    (one_time_date IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_heating_rules_station ON heating_rules(station_code);
CREATE INDEX IF NOT EXISTS idx_heating_rules_updated ON heating_rules(updated_at);

-- Cache of last FusionSolar real-time KPI per station (to reduce API calls from UI)
CREATE TABLE IF NOT EXISTS station_realtime_cache (
  station_code VARCHAR(64) PRIMARY KEY,
  data JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Optional: multiple Northbound API accounts for scaling (e.g. 1 per N stations)
CREATE TABLE IF NOT EXISTS fusionsolar_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(255) NOT NULL UNIQUE,
  password_encrypted VARCHAR(512),
  base_url VARCHAR(256) NOT NULL DEFAULT 'https://eu5.fusionsolar.huawei.com',
  station_codes TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Trigger to refresh updated_at
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS heating_rules_updated_at ON heating_rules;
CREATE TRIGGER heating_rules_updated_at
  BEFORE UPDATE ON heating_rules
  FOR EACH ROW EXECUTE PROCEDURE set_updated_at();
