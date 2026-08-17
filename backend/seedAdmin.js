/*
  Seed or update an admin user.
  Usage:
    node backend/seedAdmin.js <email> <password> [name]
*/

const { v4: uuidv4 } = require('uuid');
const path = require('path');
const dotenv = require('dotenv');
const { runQuery, runExecute } = require('./db');

// Load env from backend/.env then project root .env
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const email = process.argv[2];
const password = process.argv[3];
const name = process.argv[4] || 'Administrator';

async function main() {
  try {
    if (!email || !password) {
      console.error('Usage: node backend/seedAdmin.js <email> <password> [name]');
      process.exit(1);
    }

    console.log(`Ensuring admin user exists: ${email}`);
    const existing = await runQuery('SELECT TOP 1 id, email FROM users WHERE email = ?', [email]);
    if (existing.length === 0) {
      const id = uuidv4();
      await runExecute(
        `INSERT INTO users (id, name, email, password, role, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', 'active', (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))`,
        [id, name, email, password]
      );
      console.log('Admin user created.');
    } else {
      await runExecute(
        `UPDATE users SET name = ?, password = ?, role = 'admin', status = 'active', updated_at = (SELECT CURRENT_TIMESTAMP)
         WHERE email = ?`,
        [name, password, email]
      );
      console.log('Admin user updated.');
    }

    const check = await runQuery('SELECT TOP 1 id, name, email, role, status FROM users WHERE email = ?', [email]);
    console.log('Current admin row:', check[0]);
  } catch (err) {
    console.error('Seeding admin failed:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  main().then(() => process.exit(0));
}


