const pool = require('./index');

const initDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS parking_spaces (
      id               SERIAL PRIMARY KEY,
      code             VARCHAR(50)    UNIQUE NOT NULL,
      name             VARCHAR(255)   NOT NULL,
      total_spaces     INTEGER        NOT NULL CHECK (total_spaces > 0),
      available_spaces INTEGER        NOT NULL CHECK (available_spaces >= 0),
      location         VARCHAR(255)   NOT NULL,
      fee_per_hour     NUMERIC(12, 2) NOT NULL CHECK (fee_per_hour >= 0),
      created_at       TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS car_entries (
      id              SERIAL PRIMARY KEY,
      plate_number    VARCHAR(30)    NOT NULL,
      parking_code    VARCHAR(50)    NOT NULL REFERENCES parking_spaces(code),
      entry_time      TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
      exit_time       TIMESTAMP,
      charged_amount  NUMERIC(12, 2) DEFAULT 0,
      ticket_number   VARCHAR(60)    UNIQUE NOT NULL,
      created_at      TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Index for fast date-range report queries
  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_car_entries_entry_time ON car_entries(entry_time)
  `);

  console.log('[Parking Service] Tables ready');
};

module.exports = initDB;
