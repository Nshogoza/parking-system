const pool = require('./index');

const initDB = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id          SERIAL PRIMARY KEY,
      first_name  VARCHAR(100)  NOT NULL,
      last_name   VARCHAR(100)  NOT NULL,
      email       VARCHAR(255)  UNIQUE NOT NULL,
      password    VARCHAR(255)  NOT NULL,
      role        VARCHAR(20)   NOT NULL DEFAULT 'ATTENDANT'
                                CHECK (role IN ('ADMIN', 'ATTENDANT')),
      created_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add OTP + verification columns to existing tables safely
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified    BOOLEAN     DEFAULT FALSE`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_code       VARCHAR(6)`);
  await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_expires_at TIMESTAMP`);

  console.log('[Auth Service] Users table ready');
};

module.exports = initDB;
