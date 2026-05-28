require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const pool   = require('./index');
const initDB = require('./init');

const seed = async () => {
  await initDB();

  const email     = process.env.ADMIN_EMAIL    || 'admin@parkms.com';
  const password  = process.env.ADMIN_PASSWORD || 'Admin@1234';
  const firstName = process.env.ADMIN_FIRSTNAME || 'Super';
  const lastName  = process.env.ADMIN_LASTNAME  || 'Admin';

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    console.log(`Admin already exists: ${email}`);
    process.exit(0);
  }

  const hashed = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (first_name, last_name, email, password, role, is_verified)
     VALUES ($1, $2, $3, $4, 'ADMIN', TRUE)`,
    [firstName, lastName, email, hashed]
  );

  console.log('Admin seeded successfully!');
  console.log(`  Email:    ${email}`);
  console.log(`  Password: ${password}`);
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
