/*
  Database and login smoke test.
  Usage:
    node backend/testDbLogin.js [email] [password]
*/

const { getDbEnvStatus, testConnection, runSingle } = require('./db');

const email = process.argv[2];
const password = process.argv[3];

async function main() {
  if (!email || !password) {
    console.error('Usage: node backend/testDbLogin.js <email> <password>');
    process.exit(1);
  }

  console.log('--- DB Status ---');
  console.log(getDbEnvStatus());

  const connected = await testConnection();
  console.log('Connection:', connected ? 'OK' : 'FAILED');
  if (!connected) process.exit(1);

  const user = await runSingle(
    'SELECT id, name, email, role, status FROM users WHERE email = ? AND password = ?',
    [email, password]
  );

  if (!user) {
    console.log('Login test: FAILED');
    process.exit(2);
  }

  console.log('Login test: OK');
  console.log('User:', user);
}

main().catch((error) => {
  console.error('DB smoke test failed:', error);
  process.exit(1);
});
