const { runExecute, buildSqlConfig, initializeDatabase, getDbEnvStatus } = require('./db');
const sql = require('mssql');
require('dotenv').config();

async function ensureDatabaseExists() {
  const database = process.env.SQL_SERVER_DB;
  const masterConfig = buildSqlConfig('master');

  let pool;
  try {
    pool = await sql.connect(masterConfig);
    await pool
      .request()
      .query(
        `IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'${database}')
         BEGIN
           CREATE DATABASE [${database}];
         END`
      );
  } finally {
    if (pool) await pool.close();
  }
}

async function setupDatabase() {
  try {
    await initializeDatabase();
    const { driver } = getDbEnvStatus();
    if (driver === 'mssql') {
      console.log('Setting up SQL Server database...');
      await ensureDatabaseExists();
    } else {
      console.log('Setting up SQLite database...');
    }

    const tables = [
      `IF OBJECT_ID('dbo.users','U') IS NULL
       CREATE TABLE dbo.users (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         name NVARCHAR(255) NOT NULL,
         email NVARCHAR(255) NOT NULL UNIQUE,
         password NVARCHAR(255) NOT NULL,
         role NVARCHAR(50) NOT NULL DEFAULT 'user',
         status NVARCHAR(50) NULL,
         avatar NVARCHAR(1024) NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
       )`,
      `IF OBJECT_ID('dbo.departments','U') IS NULL
       CREATE TABLE dbo.departments (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         name NVARCHAR(255) NOT NULL,
         description NVARCHAR(1000) NULL,
         manager NVARCHAR(255) NULL,
         budget DECIMAL(18,2) NOT NULL DEFAULT 0,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
       )`,
      `IF OBJECT_ID('dbo.drivers','U') IS NULL
       CREATE TABLE dbo.drivers (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         name NVARCHAR(255) NOT NULL,
         license_number NVARCHAR(255) NOT NULL UNIQUE,
         license_expiry DATETIME2 NOT NULL,
         contact_number NVARCHAR(50) NULL,
         email NVARCHAR(255) NULL,
         status NVARCHAR(50) NOT NULL DEFAULT 'active',
         assigned_vehicle_id NVARCHAR(36) NULL,
         department_id NVARCHAR(36) NULL,
         profile_image NVARCHAR(1024) NULL,
         hire_date DATETIME2 NULL,
         emergency_contact_name NVARCHAR(255) NULL,
         emergency_contact_phone NVARCHAR(50) NULL,
         emergency_contact_relationship NVARCHAR(100) NULL,
         rating FLOAT NOT NULL DEFAULT 0,
         violations INT NOT NULL DEFAULT 0,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_drivers_department FOREIGN KEY (department_id) REFERENCES departments(id)
       )`,
      `IF OBJECT_ID('dbo.vehicles','U') IS NULL
       CREATE TABLE dbo.vehicles (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         plate_number NVARCHAR(50) NOT NULL UNIQUE,
         type NVARCHAR(100) NOT NULL,
         model NVARCHAR(255) NOT NULL,
         year INT NOT NULL,
         color NVARCHAR(100) NULL,
         vin NVARCHAR(100) NULL UNIQUE,
         status NVARCHAR(50) NOT NULL DEFAULT 'active',
         fuel_type NVARCHAR(50) NOT NULL,
         current_mileage FLOAT NOT NULL DEFAULT 0,
         assigned_driver_id NVARCHAR(36) NULL,
         last_service_date DATETIME2 NULL,
         next_service_due DATETIME2 NULL,
         registration_expiry DATETIME2 NULL,
         insurance_expiry DATETIME2 NULL,
         last_location_lat FLOAT NULL,
         last_location_lng FLOAT NULL,
         department_id NVARCHAR(36) NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_vehicles_driver FOREIGN KEY (assigned_driver_id) REFERENCES drivers(id),
         CONSTRAINT FK_vehicles_department FOREIGN KEY (department_id) REFERENCES departments(id)
       )`,
      `IF OBJECT_ID('dbo.trips','U') IS NULL
       CREATE TABLE dbo.trips (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         vehicle_id NVARCHAR(36) NOT NULL,
         driver_id NVARCHAR(36) NULL,
         start_time DATETIME2 NOT NULL,
         end_time DATETIME2 NULL,
         start_location NVARCHAR(255) NULL,
         end_location NVARCHAR(255) NULL,
         status NVARCHAR(50) NOT NULL DEFAULT 'scheduled',
         distance FLOAT NULL,
         purpose NVARCHAR(1000) NULL,
         fuel_consumed FLOAT NULL,
         notes NVARCHAR(2000) NULL,
         department_id NVARCHAR(36) NULL,
         passengers INT NOT NULL DEFAULT 1,
         companions NVARCHAR(1000) NULL,
         start_odometer FLOAT NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_trips_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
         CONSTRAINT FK_trips_driver FOREIGN KEY (driver_id) REFERENCES drivers(id),
         CONSTRAINT FK_trips_department FOREIGN KEY (department_id) REFERENCES departments(id)
       )`,
      `IF OBJECT_ID('dbo.fuel_records','U') IS NULL
       CREATE TABLE dbo.fuel_records (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         vehicle_id NVARCHAR(36) NOT NULL,
         driver_id NVARCHAR(36) NULL,
         date DATETIME2 NOT NULL,
         fuel_amount FLOAT NOT NULL,
         fuel_type NVARCHAR(50) NOT NULL,
         cost DECIMAL(18,2) NOT NULL,
         odometer FLOAT NULL,
         remaining_liters FLOAT NULL,
         remaining_egp DECIMAL(18,2) NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_fuel_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
         CONSTRAINT FK_fuel_driver FOREIGN KEY (driver_id) REFERENCES drivers(id)
       )`,
      `IF OBJECT_ID('dbo.maintenance_records','U') IS NULL
       CREATE TABLE dbo.maintenance_records (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         vehicle_id NVARCHAR(36) NOT NULL,
         maintenance_type NVARCHAR(100) NOT NULL,
         service_date DATETIME2 NULL,
         description NVARCHAR(2000) NOT NULL,
         service_center_type NVARCHAR(50) NULL,
         status NVARCHAR(50) NOT NULL DEFAULT 'scheduled',
         previous_service_due DATETIME2 NULL,
         notes NVARCHAR(2000) NULL,
         mileage FLOAT NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_maint_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
         CONSTRAINT CK_maintenance_service_center_type CHECK (service_center_type IS NULL OR service_center_type IN (N'توكيل', N'مركز خارجي', N'داخل الهيئة'))
       )`,
      `IF OBJECT_ID('dbo.documents','U') IS NULL
       CREATE TABLE dbo.documents (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         type NVARCHAR(100) NOT NULL,
         vehicle_id NVARCHAR(36) NULL,
         driver_id NVARCHAR(36) NULL,
         document_number NVARCHAR(255) NULL,
         issue_date DATETIME2 NULL,
         expiry_date DATETIME2 NULL,
         issuing_authority NVARCHAR(255) NULL,
         document_url NVARCHAR(1024) NULL,
         status NVARCHAR(50) NOT NULL DEFAULT 'active',
         notes NVARCHAR(2000) NULL,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         CONSTRAINT FK_doc_vehicle FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
         CONSTRAINT FK_doc_driver FOREIGN KEY (driver_id) REFERENCES drivers(id)
       )`,
      `IF OBJECT_ID('dbo.service_centers','U') IS NULL
       CREATE TABLE dbo.service_centers (
         id NVARCHAR(36) NOT NULL PRIMARY KEY,
         name NVARCHAR(255) NOT NULL,
         address NVARCHAR(500) NULL,
         phone NVARCHAR(50) NULL,
         email NVARCHAR(255) NULL,
         is_government_owned BIT NOT NULL DEFAULT 0,
         created_at DATETIME2 NOT NULL DEFAULT GETDATE(),
         updated_at DATETIME2 NOT NULL DEFAULT GETDATE()
       )`,
    ];

    for (const q of tables) {
      await runExecute(q);
    }

    // Ensure columns exist for existing databases
    const migrations = [
      {
        name: 'trips companions and start_odometer',
        sql: `
          IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'trips' AND COLUMN_NAME = 'companions')
          BEGIN ALTER TABLE trips ADD companions NVARCHAR(1000) NULL END

          IF NOT EXISTS (SELECT * FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'trips' AND COLUMN_NAME = 'start_odometer')
          BEGIN ALTER TABLE trips ADD start_odometer FLOAT NULL END
        `
      },
      {
        name: 'fuel_records remaining balance fields',
        sql: `
          IF COL_LENGTH('dbo.fuel_records', 'remaining_liters') IS NULL
          BEGIN ALTER TABLE dbo.fuel_records ADD remaining_liters FLOAT NULL END

          IF COL_LENGTH('dbo.fuel_records', 'remaining_egp') IS NULL
          BEGIN ALTER TABLE dbo.fuel_records ADD remaining_egp DECIMAL(18,2) NULL END

          IF COL_LENGTH('dbo.fuel_records', 'station_name') IS NOT NULL
          BEGIN ALTER TABLE dbo.fuel_records DROP COLUMN station_name END

          IF COL_LENGTH('dbo.fuel_records', 'notes') IS NOT NULL
          BEGIN ALTER TABLE dbo.fuel_records DROP COLUMN notes END
        `,
      },
      {
        name: 'maintenance_records service center and previous service date',
        sql: `
          IF COL_LENGTH('dbo.maintenance_records', 'service_center_type') IS NULL
          BEGIN ALTER TABLE dbo.maintenance_records ADD service_center_type NVARCHAR(50) NULL END

          IF COL_LENGTH('dbo.maintenance_records', 'previous_service_due') IS NULL
          BEGIN ALTER TABLE dbo.maintenance_records ADD previous_service_due DATETIME2 NULL END

          IF NOT EXISTS (
            SELECT 1 FROM sys.check_constraints
            WHERE name = 'CK_maintenance_service_center_type'
              AND parent_object_id = OBJECT_ID('dbo.maintenance_records')
          )
          BEGIN
            ALTER TABLE dbo.maintenance_records
            ADD CONSTRAINT CK_maintenance_service_center_type
            CHECK (service_center_type IS NULL OR service_center_type IN (N'توكيل', N'مركز خارجي', N'داخل الهيئة'))
          END
        `,
      },
    ];

    for (const migration of migrations) {
      try {
        await runExecute(migration.sql);
      } catch (error) {
        console.warn(`Note: Could not apply migration "${migration.name}":`, error.message);
      }
    }

    console.log('Database setup completed successfully');
  } catch (error) {
    console.error('Error setting up database:', error);
    throw error;
  }
}

if (require.main === module) {
  setupDatabase()
    .then(() => {
      console.log('Database setup completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database setup failed:', error);
      process.exit(1);
    });
}

module.exports = { setupDatabase };
