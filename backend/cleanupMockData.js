const { runExecute } = require('./db');

async function cleanupMockData() {
  await runExecute(
    `DELETE FROM documents
     WHERE vehicle_id = 'vehicle-demo'
        OR driver_id = 'driver-demo'
        OR document_number LIKE 'MOCK-%'`
  );

  await runExecute(
    `DELETE FROM fuel_records
     WHERE vehicle_id = 'vehicle-demo'
        OR driver_id = 'driver-demo'`
  );

  await runExecute(
    `DELETE FROM maintenance_records
     WHERE vehicle_id = 'vehicle-demo'
        OR description LIKE '%اختبار%'
        OR description LIKE '%demo%'`
  );

  await runExecute(
    `DELETE FROM trips
     WHERE vehicle_id = 'vehicle-demo'
        OR driver_id = 'driver-demo'
        OR purpose LIKE '%اختبار%'
        OR purpose LIKE '%demo%'`
  );

  await runExecute(
    `UPDATE drivers
     SET assigned_vehicle_id = NULL
     WHERE assigned_vehicle_id = 'vehicle-demo'`
  );

  await runExecute(
    `DELETE FROM vehicles
     WHERE id = 'vehicle-demo'
        OR plate_number = 'أ ب ج 1234'
        OR (model = 'Toyota Corolla' AND year = 2024)`
  );

  await runExecute(
    `DELETE FROM drivers
     WHERE id = 'driver-demo'
        OR email = 'driver@example.com'
        OR name = 'سائق تجريبي'`
  );

  await runExecute(
    `DELETE FROM users
     WHERE email IN ('admin@fleetgov.com', 'driver@fleetgov.com', 'maintenance@fleetgov.com', 'analyst@fleetgov.com')
        OR id IN ('demo-admin', 'demo-driver', 'demo-maintenance', 'demo-analyst')`
  );
}

cleanupMockData()
  .then(() => {
    console.log('Mock data cleanup completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Mock data cleanup failed:', error?.message || error);
    process.exit(1);
  });
