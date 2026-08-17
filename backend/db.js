const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');
const mssql = require('mssql');

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

let sqlite3;
try {
  sqlite3 = require('sqlite3').verbose();
} catch (e) {
  // Loaded dynamically if needed
}

function truthyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

const sqlEnv = {
  HOST: process.env.SQL_SERVER_HOST || process.env.MSSQL_HOST || process.env.DB_HOST,
  DB: process.env.SQL_SERVER_DB || process.env.MSSQL_DB || process.env.DB_NAME || 'FleetManagement',
  USER: process.env.SQL_SERVER_USER || process.env.MSSQL_USER || process.env.DB_USER,
  PASSWORD: process.env.SQL_SERVER_PASSWORD || process.env.MSSQL_PASSWORD || process.env.DB_PASSWORD,
  PORT: process.env.SQL_SERVER_PORT || process.env.MSSQL_PORT || process.env.DB_PORT,
  INSTANCE: process.env.SQL_SERVER_INSTANCE || process.env.MSSQL_INSTANCE || process.env.DB_INSTANCE,
};

const isMssqlConfigured = Boolean(
  truthyString(sqlEnv.HOST) &&
  truthyString(sqlEnv.DB) &&
  truthyString(sqlEnv.USER) &&
  truthyString(sqlEnv.PASSWORD)
);

// We mark isConfigured as true so that server.js endpoints are active (using either MSSQL or SQLite fallback)
const isConfigured = true;

// Default driver selection
let currentDriver = 'sqlite';
const dbPath = path.resolve(__dirname, process.env.SQLITE_DB_PATH || './data/fleet.sqlite');
let sqliteDb = null;

function getDbEnvStatus() {
  return {
    driver: currentDriver,
    preferredDriver: process.env.DB_DRIVER || 'sqlite',
    sqlitePath: dbPath,
    host: sqlEnv.HOST,
    db: sqlEnv.DB,
    user: sqlEnv.USER,
    passwordSet: truthyString(sqlEnv.PASSWORD),
    port: sqlEnv.PORT || '1433',
    instance: sqlEnv.INSTANCE || '',
  };
}

function buildSqlConfig(database = sqlEnv.DB) {
  const options = {
    encrypt: false,
    trustServerCertificate: true,
  };
  if (truthyString(sqlEnv.INSTANCE)) {
    options.instanceName = sqlEnv.INSTANCE;
  }

  const config = {
    user: sqlEnv.USER,
    password: sqlEnv.PASSWORD,
    database,
    server: sqlEnv.HOST,
    connectionTimeout: Number(process.env.DB_CONNECTION_TIMEOUT_MS || 15000),
    requestTimeout: Number(process.env.DB_REQUEST_TIMEOUT_MS || 15000),
    options,
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000,
    },
  };

  if (!truthyString(sqlEnv.INSTANCE)) {
    config.port = sqlEnv.PORT ? parseInt(sqlEnv.PORT, 10) : 1433;
  } else if (sqlEnv.PORT) {
    const parsed = parseInt(sqlEnv.PORT, 10);
    if (!Number.isNaN(parsed)) config.port = parsed;
  }

  return config;
}

let poolPromise;

async function getMssqlPool() {
  if (!isMssqlConfigured) {
    const error = new Error('MSSQL_NOT_CONFIGURED');
    error.code = 'MSSQL_NOT_CONFIGURED';
    throw error;
  }

  if (poolPromise) return poolPromise;

  const config = buildSqlConfig();
  poolPromise = new mssql.ConnectionPool(config)
    .connect()
    .then(pool => {
      console.log('Connected to SQL Server');
      return pool;
    })
    .catch(err => {
      poolPromise = null;
      console.error('SQL Server connection error:', err);
      throw err;
    });

  return poolPromise;
}

function getSqliteDb() {
  if (sqliteDb) return sqliteDb;
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!sqlite3) {
    sqlite3 = require('sqlite3').verbose();
  }
  sqliteDb = new sqlite3.Database(dbPath);
  return sqliteDb;
}

function translateSql(sqlText) {
  let sql = sqlText;

  // Replace IF OBJECT_ID('dbo.users','U') IS NULL CREATE TABLE dbo.users ( ... )
  // with CREATE TABLE IF NOT EXISTS users ( ... )
  const objectIdRegex = /IF\s+OBJECT_ID\(\s*['"](?:dbo\.)?(\w+)['"]\s*,\s*['"]U['"]\s*\)\s+IS\s+NULL\s+(CREATE\s+TABLE\s+(?:dbo\.)?\1\s*\([\s\S]+\))/i;
  const objectIdMatch = sql.match(objectIdRegex);
  if (objectIdMatch) {
    const createTableSql = objectIdMatch[2];
    sql = createTableSql.replace(/CREATE\s+TABLE\s+(?:dbo\.)?(\w+)/i, 'CREATE TABLE IF NOT EXISTS $1');
  }

  // Remove N prefix from unicode string literals (e.g. N'توكيل' -> 'توكيل')
  sql = sql.replace(/(?<=^|[^a-zA-Z0-9_])N'([^']*)'/gi, "'$1'");

  // Remove dbo. schema prefix
  sql = sql.replace(/\bdbo\./gi, '');

  // Translate SELECT TOP (N) / SELECT TOP N
  const topRegex = /SELECT\s+TOP\s*\(?(\d+)\)?\s+/i;
  const topMatch = sql.match(topRegex);
  if (topMatch) {
    const limit = topMatch[1];
    sql = sql.replace(topRegex, 'SELECT ');
    if (!/LIMIT\s+\d+/i.test(sql)) {
      sql = sql + ` LIMIT ${limit}`;
    }
  }

  // Replace SQL Server specific date functions
  sql = sql.replace(/GETDATE\(\)/gi, 'CURRENT_TIMESTAMP');

  // Translate DATEDIFF(DAY, date1, date2) to (julianday(date2) - julianday(date1))
  sql = sql.replace(/DATEDIFF\s*\(\s*DAY\s*,\s*([^,]+)\s*,\s*([^)]+)\)/gi, '(julianday($2) - julianday($1))');

  // Translate DATEADD(MONTH, offset, date) with support for nested functions
  let dateaddIndex;
  while ((dateaddIndex = sql.toUpperCase().indexOf('DATEADD(MONTH,')) !== -1) {
    let openCount = 0;
    let endIndex = -1;
    for (let i = dateaddIndex + 7; i < sql.length; i++) {
      if (sql[i] === '(') openCount++;
      if (sql[i] === ')') {
        openCount--;
        if (openCount === 0) {
          endIndex = i;
          break;
        }
      }
    }
    if (endIndex !== -1) {
      const sub = sql.substring(dateaddIndex, endIndex + 1);
      const match = sub.match(/DATEADD\s*\(\s*MONTH\s*,\s*(-?\d+)/i);
      if (match) {
        const offset = match[1];
        sql = sql.substring(0, dateaddIndex) + `date('now', 'start of month', '${offset} month')` + sql.substring(endIndex + 1);
      } else {
        break;
      }
    } else {
      break;
    }
  }

  // Translate EOMONTH
  sql = sql.replace(/EOMONTH\s*\(\s*GETDATE\(\)\s*\)/gi, "date('now', 'start of month', '+1 month', '-1 day')");
  sql = sql.replace(/EOMONTH\s*\(\s*CURRENT_TIMESTAMP\s*\)/gi, "date('now', 'start of month', '+1 month', '-1 day')");

  // Translate ISNULL to COALESCE
  sql = sql.replace(/\bISNULL\b/gi, 'COALESCE');

  // Translate MONTH(x) to CAST(strftime('%m', x) AS INTEGER)
  sql = sql.replace(/\bMONTH\s*\(\s*([\s\S]+?)\s*\)/gi, "CAST(strftime('%m', $1) AS INTEGER)");

  // Translate YEAR(x) to CAST(strftime('%Y', x) AS INTEGER)
  sql = sql.replace(/\bYEAR\s*\(\s*([\s\S]+?)\s*\)/gi, "CAST(strftime('%Y', $1) AS INTEGER)");

  return sql;
}

function normalizeParams(params = []) {
  return params.map((value) => (value === undefined ? null : value));
}

async function runQuery(sqlText, params = []) {
  if (currentDriver === 'sqlite') {
    return new Promise((resolve, reject) => {
      const db = getSqliteDb();
      const query = translateSql(sqlText);
      db.all(query, params, (err, rows) => {
        if (err) {
          console.error('SQLite query error:', err.message, 'SQL:', query);
          reject(err);
        } else {
          resolve(rows || []);
        }
      });
    });
  }

  const pool = await getMssqlPool();
  const request = pool.request();
  
  const normalized = normalizeParams(params);
  normalized.forEach((value, index) => request.input(`p${index}`, value));

  const parts = sqlText.split('?');
  let rebuilt = parts[0];
  for (let i = 1; i < parts.length; i += 1) {
    rebuilt += `@p${i - 1}` + parts[i];
  }

  const result = await request.query(rebuilt);
  return result.recordset || [];
}

async function runSingle(sqlText, params = []) {
  const rows = await runQuery(sqlText, params);
  return rows[0] || null;
}

async function runExecute(sqlText, params = []) {
  if (currentDriver === 'sqlite') {
    return new Promise((resolve, reject) => {
      const db = getSqliteDb();
      const query = translateSql(sqlText);
      db.run(query, params, function (err) {
        if (err) {
          console.error('SQLite execute error:', err.message, 'SQL:', query);
          reject(err);
        } else {
          resolve({ rowsAffected: this.changes || 0 });
        }
      });
    });
  }

  const pool = await getMssqlPool();
  const request = pool.request();
  
  const normalized = normalizeParams(params);
  normalized.forEach((value, index) => request.input(`p${index}`, value));

  const parts = sqlText.split('?');
  let rebuilt = parts[0];
  for (let i = 1; i < parts.length; i += 1) {
    rebuilt += `@p${i - 1}` + parts[i];
  }

  const result = await request.query(rebuilt);
  return { rowsAffected: result.rowsAffected?.reduce((a, b) => a + b, 0) || 0 };
}

async function testConnection() {
  if (currentDriver === 'sqlite') {
    try {
      await runSingle('SELECT 1 as ok');
      return true;
    } catch (error) {
      console.error('Error testing SQLite database connection:', error);
      return false;
    }
  }

  try {
    await runSingle('SELECT 1 as ok');
    return true;
  } catch (error) {
    console.error('Error testing database connection:', error);
    return false;
  }
}

async function initializeDatabase() {
  const driverPref = (process.env.DB_DRIVER || '').toLowerCase();
  
  if (driverPref === 'sqlite') {
    currentDriver = 'sqlite';
    console.log('Using SQLite database at:', dbPath);
    return true;
  }

  if (isMssqlConfigured) {
    try {
      currentDriver = 'mssql';
      const connected = await testConnection();
      if (connected) {
        console.log('Successfully connected to SQL Server');
        return true;
      }
    } catch (err) {
      console.warn('Failed to connect to SQL Server:', err.message);
    }
  }

  if (process.env.DB_FALLBACK_TO_SQLITE === 'true' || !process.env.DB_DRIVER || driverPref === 'sqlite' || !isMssqlConfigured) {
    console.log('Falling back to SQLite database at:', dbPath);
    currentDriver = 'sqlite';
    return true;
  }

  throw new Error('MSSQL is not configured/connected and SQLite fallback is disabled');
}

module.exports = {
  isConfigured,
  getDbEnvStatus,
  testConnection,
  runQuery,
  runSingle,
  runExecute,
  buildSqlConfig,
  initializeDatabase,
};
