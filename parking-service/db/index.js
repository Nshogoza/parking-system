const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'parking_db',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || 'password',
});

pool.on('connect', () => console.log('[Parking Service] PostgreSQL connected'));
pool.on('error',   (err) => console.error('[Parking Service] DB pool error', err.message));

module.exports = pool;
