const express = require('express');
const cors = require('cors');
const { runQuery, runSingle, runExecute, isConfigured, getDbEnvStatus, initializeDatabase } = require('./db');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const ROLE_ADMIN = 'admin';
const ROLE_USER = 'user';

const emptyDashboardStats = {
  totalVehicles: 0,
  activeVehicles: 0,
  inMaintenanceVehicles: 0,
  inactiveVehicles: 0,
  totalDrivers: 0,
  activeDrivers: 0,
  totalTripsThisMonth: 0,
  totalDistanceThisMonth: 0,
  fuelConsumedThisMonth: 0,
  fuelCostThisMonth: 0,
  maintenanceCostThisMonth: 0,
  fleetUtilization: 0,
  averageFuelEfficiency: 0,
  costPerKilometer: 0,
  upcomingMaintenance: 0,
  expiringDocuments: 0,
  monthlySeries: [],
};

function normalizeRole(role) {
  return String(role || '').toLowerCase() === ROLE_ADMIN ? ROLE_ADMIN : ROLE_USER;
}

function normalizeUserRole(user) {
  if (!user) return user;
  return {
    ...user,
    role: normalizeRole(user.role),
  };
}

// Middleware
app.use(cors());
app.use(express.json());

// Helper: ensure a department row exists to satisfy FK constraints
async function ensureDepartmentExists(departmentId, departmentName) {
  try {
    if (!departmentId) return;
    const existing = await runSingle('SELECT id FROM departments WHERE id = ?', [departmentId]);
    if (!existing) {
      await runExecute(
        'INSERT INTO departments (id, name) VALUES (?, ?)',
        [departmentId, departmentName || String(departmentId)]
      );
    }
  } catch (e) {
    // Log but do not throw to avoid masking original operations; FK will still protect consistency
    console.error('ensureDepartmentExists failed:', e?.message || e);
  }
}

const MAINTENANCE_SERVICE_CENTER_TYPES = ['توكيل', 'مركز خارجي'];

function parseRequiredNumber(value, fieldName) {
  const numberValue = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(numberValue)) {
    const error = new Error(`${fieldName} must be a valid number`);
    error.status = 400;
    throw error;
  }
  if (numberValue < 0) {
    const error = new Error(`${fieldName} must be zero or greater`);
    error.status = 400;
    throw error;
  }
  return numberValue;
}

function parseOptionalNumber(value, fieldName) {
  if (value === '' || value === null || value === undefined) return null;
  return parseRequiredNumber(value, fieldName);
}

function parseRequiredText(value, fieldName) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    const error = new Error(`${fieldName} is required`);
    error.status = 400;
    throw error;
  }
  return value.trim();
}

function validateMaintenanceServiceCenterType(value) {
  const serviceCenterType = parseRequiredText(value, 'service_center_type');
  if (!MAINTENANCE_SERVICE_CENTER_TYPES.includes(serviceCenterType)) {
    const error = new Error('service_center_type must be one of: توكيل, مركز خارجي');
    error.status = 400;
    throw error;
  }
  return serviceCenterType;
}

function isDbUnavailableError(error) {
  return ['DB_NOT_CONFIGURED', 'DB_TEMPORARILY_UNAVAILABLE', 'ETIMEOUT', 'ESOCKET', 'ECONNREFUSED'].includes(error?.code) ||
    /DB_TEMPORARILY_UNAVAILABLE|DB_NOT_CONFIGURED|Failed to connect/i.test(error?.message || '');
}

async function removeMockDataIfPresent() {
  if (!isConfigured) return;
  try {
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
          OR purpose LIKE '%demo%'
          OR purpose LIKE '%اختبار%'`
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
          OR model = 'Toyota Corolla' AND year = 2024`
    );
    await runExecute(
      `DELETE FROM drivers
       WHERE id = 'driver-demo'
          OR email IN ('driver@example.com')
          OR name = 'سائق تجريبي'`
    );
    await runExecute(
      `DELETE FROM users
       WHERE email IN ('admin@fleetgov.com', 'driver@fleetgov.com', 'maintenance@fleetgov.com', 'analyst@fleetgov.com')
          OR id IN ('demo-admin', 'demo-driver', 'demo-maintenance', 'demo-analyst')`
    );
  } catch (error) {
    console.error('Mock data cleanup failed:', error?.message || error);
  }
}

async function buildChatbotContext() {
  if (!isConfigured) {
    return {
      mode: 'fallback',
      note: 'Database is not configured. Use demo credentials and available UI context.',
    };
  }

  const safeLimit = 12;
  const [
    vehicleStats,
    driverStats,
    tripStats,
    fuelStats,
    maintenanceStats,
    documentStats,
    recentVehicles,
    recentDrivers,
    recentTrips,
    recentFuelRecords,
    recentMaintenanceRecords,
    recentDocuments,
    recentDepartments,
  ] = await Promise.all([
    runSingle('SELECT COUNT(*) as total, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as active FROM vehicles', ['active']),
    runSingle('SELECT COUNT(*) as total, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as active FROM drivers', ['active']),
    runSingle('SELECT COUNT(*) as total FROM trips'),
    runSingle('SELECT COUNT(*) as total, SUM(cost) as totalCost FROM fuel_records'),
    runSingle('SELECT COUNT(*) as total FROM maintenance_records'),
    runSingle('SELECT COUNT(*) as total FROM documents'),
    runQuery(`
      SELECT TOP (${safeLimit})
        v.id, v.plate_number, v.model, v.year, v.status,
        d.name as driver_name,
        dept.name as department_name
      FROM vehicles v
      LEFT JOIN drivers d ON d.id = v.assigned_driver_id
      LEFT JOIN departments dept ON dept.id = v.department_id
      ORDER BY v.created_at DESC
    `).catch(async () => {
      // SQLite fallback (no TOP)
      return runQuery(`
        SELECT
          v.id, v.plate_number, v.model, v.year, v.status,
          d.name as driver_name,
          dept.name as department_name
        FROM vehicles v
        LEFT JOIN drivers d ON d.id = v.assigned_driver_id
        LEFT JOIN departments dept ON dept.id = v.department_id
        ORDER BY v.created_at DESC
        LIMIT ${safeLimit}
      `);
    }),
    runQuery(`
      SELECT TOP (${safeLimit})
        d.id, d.name, d.email, d.license_number, d.status,
        dept.name as department_name
      FROM drivers d
      LEFT JOIN departments dept ON dept.id = d.department_id
      ORDER BY d.created_at DESC
    `).catch(async () => {
      return runQuery(`
        SELECT
          d.id, d.name, d.email, d.license_number, d.status,
          dept.name as department_name
        FROM drivers d
        LEFT JOIN departments dept ON dept.id = d.department_id
        ORDER BY d.created_at DESC
        LIMIT ${safeLimit}
      `);
    }),
    runQuery(`SELECT TOP (${safeLimit}) id, purpose, status, start_time, end_time, start_location, end_location FROM trips ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, purpose, status, start_time, end_time, start_location, end_location FROM trips ORDER BY created_at DESC LIMIT ${safeLimit}`)),
    runQuery(`SELECT TOP (${safeLimit}) id, date, fuel_amount, fuel_type, cost, odometer, vehicle_id, driver_id FROM fuel_records ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, date, fuel_amount, fuel_type, cost, odometer, vehicle_id, driver_id FROM fuel_records ORDER BY created_at DESC LIMIT ${safeLimit}`)),
    runQuery(`SELECT TOP (${safeLimit}) id, maintenance_type, status, service_date, description, vehicle_id FROM maintenance_records ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, maintenance_type, status, service_date, description, vehicle_id FROM maintenance_records ORDER BY created_at DESC LIMIT ${safeLimit}`)),
    runQuery(`SELECT TOP (${safeLimit}) id, type, status, expiry_date, document_number, vehicle_id, driver_id FROM documents ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, type, status, expiry_date, document_number, vehicle_id, driver_id FROM documents ORDER BY created_at DESC LIMIT ${safeLimit}`)),
    runQuery(`SELECT TOP (${safeLimit}) id, name FROM departments ORDER BY name`)
      .catch(async () => runQuery(`SELECT id, name FROM departments ORDER BY name LIMIT ${safeLimit}`)),
  ]);

  return {
    mode: 'database',
    generatedAt: new Date().toISOString(),
    stats: {
      vehicles: vehicleStats || {},
      drivers: driverStats || {},
      trips: tripStats || {},
      fuel: fuelStats || {},
      maintenance: maintenanceStats || {},
      documents: documentStats || {},
    },
    recent: {
      vehicles: recentVehicles || [],
      drivers: recentDrivers || [],
      trips: recentTrips || [],
      fuelRecords: recentFuelRecords || [],
      maintenanceRecords: recentMaintenanceRecords || [],
      documents: recentDocuments || [],
      departments: recentDepartments || [],
    },
  };
}

function extractSearchTerms(message) {
  const text = String(message || '').trim();
  if (!text) return [];

  const terms = [];
  const pushUnique = (value) => {
    if (!value) return;
    if (!terms.includes(value)) terms.push(value);
  };
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) pushUnique(emailMatch[0]);

  // Plate numbers often contain digits and Arabic letters/spaces; keep digit groups.
  const digitGroups = text.match(/\d{2,}/g) || [];
  for (const g of digitGroups) pushUnique(g);

  // Split by whitespace/punctuation, keep meaningful Arabic/Latin tokens.
  for (const token of text.split(/[\s,;:،؟!()\[\]{}"']+/).filter(Boolean)) {
    if (token.length >= 3) pushUnique(token);
  }

  return terms.slice(0, 6);
}

function tryConversationalReply(message) {
  const q = String(message || '').trim().toLowerCase();
  if (!q) return null;

  const greetings = ['اهلا', 'أهلا', 'السلام', 'hi', 'hello', 'هاي'];
  if (greetings.some(g => q.includes(g.toLowerCase()))) {
    return 'أهلاً بيك! اسألني عن أي حاجة في النظام: مركبات، سائقين، رحلات، وقود، صيانة أو مستندات.';
  }

  if (q.includes('عامل اي') || q.includes('اخبارك') || q.includes('عامل ايه')) {
    return 'تمام والحمد لله 🙌 قولي محتاج تعرف إيه من بيانات النظام وأنا أجيبها لك مباشرة.';
  }

  if (q.includes('كويس') || q.includes('يعني كويس')) {
    return 'كلمة "كويس" معناها: جيد أو تمام. لو تقصد حالة/بيان في النظام، اكتب السؤال بالتفصيل وأنا أجاوبك فورًا.';
  }

  if (q.length <= 3) {
    return 'وضح سؤالك شوية (مثال: "مين السائق المعين للمركبة 1234؟").';
  }

  return null;
}

function sanitizeAssistantReply(text) {
  let reply = String(text || '').trim();
  if (!reply) return 'معلش، مقدرتش أطلع رد واضح دلوقتي. جرّب تصيغ السؤال بشكل أدق.';

  // If provider accidentally echoes prompt/context blocks, strip them.
  reply = reply
    .replace(/\[CONTEXT\][\s\S]*$/i, '')
    .replace(/\[SEARCH_TERMS\][\s\S]*$/i, '')
    .replace(/\[SEARCH_RESULTS\][\s\S]*$/i, '')
    .replace(/\[CHAT_HISTORY\][\s\S]*$/i, '')
    .replace(/\[USER_QUESTION\][\s\S]*$/i, '')
    .trim();

  // Hard guard against prompt leakage.
  if (/\[CONTEXT\]|\[SEARCH_RESULTS\]|\[USER_QUESTION\]/i.test(reply)) {
    return 'لقيت بيانات لكن الرد خرج بشكل غير مناسب. اسألني بصيغة مباشرة مثل: "مين السائق المعين للمركبة 1234؟".';
  }

  // Keep chat responses concise.
  if (reply.length > 1200) {
    reply = `${reply.slice(0, 1200)}...`;
  }
  return reply;
}

const CHATBOT_ANSWER_TYPES = {
  DIRECT_LOOKUP: 'direct_lookup',
  RETRIEVAL_SUMMARY: 'retrieval_summary',
  LLM_REASONED: 'llm_reasoned',
  CLARIFICATION: 'clarification',
};

const CHATBOT_CONFIDENCE = {
  HIGH: 'high',
  MEDIUM: 'medium',
  LOW: 'low',
};

function makeChatResponse({ answerText, answerType, confidence, sources = [], meta = {} }) {
  const safeText = sanitizeAssistantReply(answerText);
  return {
    answerText: safeText,
    answerType,
    confidence,
    sources,
    meta,
    uiAction: meta?.uiAction || null,
    // Backward compatibility with current widget contract.
    reply: safeText,
  };
}

function detectIntent(message) {
  const q = String(message || '').toLowerCase();
  if (!q.trim()) return 'clarification';
  if (/(عامل اي|عامل ايه|اخبارك|السلام|اهلا|أهلا|hello|hi|هاي)/i.test(q)) return 'smalltalk';
  if (/(اجمالي|ملخص|كام|عدد|احصا|إحصا|نسبة|تكلفة)/i.test(q)) return 'summary';
  if (/(مركبة|سيارة|لوحة|plate|موديل|model)/i.test(q)) return 'vehicle_specific';
  if (/(سائق|driver|رخص|license|بريد|ايميل|email)/i.test(q)) return 'driver_specific';
  if (/(رحلة|trip|وقود|fuel|صيانة|maintenance|مستند|document)/i.test(q)) return 'ops_specific';
  return 'general';
}

function detectUiAction(message) {
  const q = String(message || '').toLowerCase();
  if (!q.trim()) return null;

  if (/(فين|ازاي|أزاي|اعمل|انشئ|اضيف|أضيف).*(مركب|سيار)|زرار.*(مركب|سيار)/i.test(q)) {
    return { route: '/المركبات', target: 'vehicles_add_button' };
  }
  if (/(فين|ازاي|أزاي|اعمل|انشئ|اضيف|أضيف).*(سائق|driver)|زرار.*(سائق|driver)/i.test(q)) {
    return { route: '/السائقين', target: 'drivers_add_button' };
  }
  if (/(مركب|سيار|لوحة)/i.test(q)) return { route: '/المركبات', target: 'vehicles_search' };
  if (/(سائق|driver|رخص)/i.test(q)) return { route: '/السائقين', target: 'drivers_search' };
  if (/(رحل|trip)/i.test(q)) return { route: '/الرحلات', target: 'trips_table' };
  if (/(صيان|maintenance)/i.test(q)) return { route: '/الصيانة', target: 'maintenance_list' };
  if (/(وقود|fuel)/i.test(q)) return { route: '/الوقود', target: 'fuel_table' };
  if (/(مستند|document)/i.test(q)) return { route: '/المستندات', target: 'documents_table' };
  if (/(اشعار|إشعار|notification)/i.test(q)) return { route: '/الإشعارات', target: 'notifications_list' };
  if (/(تقرير|تحليل|analytics|report)/i.test(q)) return { route: '/التقارير', target: 'reports_summary' };
  if (/(اعداد|إعداد|settings|user|مستخدم)/i.test(q)) return { route: '/الإعدادات', target: 'settings_users' };
  if (/(خريط|map)/i.test(q)) return { route: '/الخريطة', target: 'map_canvas' };
  if (/(لوحة|داش|إحصا|احصا)/i.test(q)) return { route: '/لوحة-التحكم', target: 'dashboard_cards' };
  return null;
}

function rankRowsByTerms(rows, terms, fields) {
  const normalizedTerms = (terms || []).map(t => String(t || '').toLowerCase()).filter(Boolean);
  if (!normalizedTerms.length) return rows.slice(0, 8);
  const scored = rows
    .map((row) => {
      let score = 0;
      for (const field of fields) {
        const value = String(row[field] || '').toLowerCase();
        for (const term of normalizedTerms) {
          if (!value) continue;
          if (value === term) score += 5;
          else if (value.startsWith(term)) score += 3;
          else if (value.includes(term)) score += 1;
        }
      }
      return { row, score };
    })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(item => item.row);
  return scored;
}

async function searchDatabase(terms) {
  if (!isConfigured || !Array.isArray(terms) || terms.length === 0) return {};
  const [vehiclesRaw, driversRaw, tripsRaw, maintenanceRaw, fuelRaw, documentsRaw] = await Promise.all([
    runQuery(`
      SELECT TOP (150) v.id, v.plate_number, v.model, v.year, v.status, v.type, v.vin, d.name as driver_name, dept.name as department_name
      FROM vehicles v
      LEFT JOIN drivers d ON d.id = v.assigned_driver_id
      LEFT JOIN departments dept ON dept.id = v.department_id
      ORDER BY v.created_at DESC
    `).catch(async () => runQuery(`
      SELECT v.id, v.plate_number, v.model, v.year, v.status, v.type, v.vin, d.name as driver_name, dept.name as department_name
      FROM vehicles v
      LEFT JOIN drivers d ON d.id = v.assigned_driver_id
      LEFT JOIN departments dept ON dept.id = v.department_id
      ORDER BY v.created_at DESC
      LIMIT 150
    `)),
    runQuery(`
      SELECT TOP (150) d.id, d.name, d.email, d.license_number, d.status, dept.name as department_name
      FROM drivers d
      LEFT JOIN departments dept ON dept.id = d.department_id
      ORDER BY d.created_at DESC
    `).catch(async () => runQuery(`
      SELECT d.id, d.name, d.email, d.license_number, d.status, dept.name as department_name
      FROM drivers d
      LEFT JOIN departments dept ON dept.id = d.department_id
      ORDER BY d.created_at DESC
      LIMIT 150
    `)),
    runQuery(`SELECT TOP (150) id, purpose, status, start_time, end_time, start_location, end_location FROM trips ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, purpose, status, start_time, end_time, start_location, end_location FROM trips ORDER BY created_at DESC LIMIT 150`)),
    runQuery(`SELECT TOP (150) id, maintenance_type, status, service_date, description, vehicle_id FROM maintenance_records ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, maintenance_type, status, service_date, description, vehicle_id FROM maintenance_records ORDER BY created_at DESC LIMIT 150`)),
    runQuery(`SELECT TOP (150) id, date, fuel_amount, fuel_type, cost, odometer, vehicle_id, driver_id FROM fuel_records ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, date, fuel_amount, fuel_type, cost, odometer, vehicle_id, driver_id FROM fuel_records ORDER BY created_at DESC LIMIT 150`)),
    runQuery(`SELECT TOP (150) id, type, status, expiry_date, document_number, vehicle_id, driver_id FROM documents ORDER BY created_at DESC`)
      .catch(async () => runQuery(`SELECT id, type, status, expiry_date, document_number, vehicle_id, driver_id FROM documents ORDER BY created_at DESC LIMIT 150`)),
  ]);

  const vehicles = rankRowsByTerms(vehiclesRaw || [], terms, ['plate_number', 'model', 'vin', 'driver_name', 'department_name']);
  const drivers = rankRowsByTerms(driversRaw || [], terms, ['name', 'email', 'license_number', 'department_name']);
  const trips = rankRowsByTerms(tripsRaw || [], terms, ['purpose', 'start_location', 'end_location', 'status']);
  const maintenance = rankRowsByTerms(maintenanceRaw || [], terms, ['maintenance_type', 'description', 'status', 'vehicle_id']);
  const fuel = rankRowsByTerms(fuelRaw || [], terms, ['fuel_type', 'vehicle_id', 'driver_id']);
  const documents = rankRowsByTerms(documentsRaw || [], terms, ['type', 'document_number', 'status', 'vehicle_id', 'driver_id']);

  return { vehicles, drivers, trips, maintenance, fuel, documents, matchedTerm: terms[0] };
}

async function lookupSingleByTerm(term) {
  if (!isConfigured || !term) return {};
  const like = `%${term}%`;

  const vehicle = await runSingle(
    `SELECT TOP (1) v.id, v.plate_number, v.model, v.year, v.status,
            d.name as driver_name, dept.name as department_name
     FROM vehicles v
     LEFT JOIN drivers d ON d.id = v.assigned_driver_id
     LEFT JOIN departments dept ON dept.id = v.department_id
     WHERE v.plate_number LIKE ? OR v.model LIKE ?`,
    [like, like]
  ).catch(async () => runSingle(
    `SELECT v.id, v.plate_number, v.model, v.year, v.status,
            d.name as driver_name, dept.name as department_name
     FROM vehicles v
     LEFT JOIN drivers d ON d.id = v.assigned_driver_id
     LEFT JOIN departments dept ON dept.id = v.department_id
     WHERE v.plate_number LIKE ? OR v.model LIKE ?
     LIMIT 1`,
    [like, like]
  ));

  const driver = await runSingle(
    `SELECT TOP (1) d.id, d.name, d.email, d.license_number, d.status, dept.name as department_name
     FROM drivers d
     LEFT JOIN departments dept ON dept.id = d.department_id
     WHERE d.email LIKE ? OR d.name LIKE ? OR d.license_number LIKE ?`,
    [like, like, like]
  ).catch(async () => runSingle(
    `SELECT d.id, d.name, d.email, d.license_number, d.status, dept.name as department_name
     FROM drivers d
     LEFT JOIN departments dept ON dept.id = d.department_id
     WHERE IFNULL(d.email,'') LIKE ? OR d.name LIKE ? OR d.license_number LIKE ?
     LIMIT 1`,
    [like, like, like]
  ));

  return { vehicle: vehicle || null, driver: driver || null };
}

function tryDirectAnswerFromLookup(message, lookup) {
  const q = String(message || '').toLowerCase();
  const vehicle = lookup?.vehicle || null;
  const driver = lookup?.driver || null;

  if (vehicle) {
    const plate = vehicle.plate_number || '';
    if (q.includes('السائق') || q.includes('المعين')) {
      return vehicle.driver_name ? `السائق المعين للمركبة ${plate}: ${vehicle.driver_name}` : `لا يوجد سائق مُعين للمركبة ${plate}.`;
    }
    if (q.includes('الفرع') || q.includes('القسم') || q.includes('الإدارة')) {
      return vehicle.department_name ? `الفرع الخاص بالمركبة ${plate}: ${vehicle.department_name}` : `الفرع الخاص بالمركبة ${plate} غير معروف.`;
    }
    if (q.includes('اسم') && q.includes('المركبة')) {
      return `المركبة: ${plate} - ${vehicle.model || ''}${vehicle.year ? ` (${vehicle.year})` : ''}`;
    }
    if (q.includes('الحالة')) {
      return `حالة المركبة ${plate}: ${vehicle.status || 'غير محددة'}`;
    }
  }

  if (driver) {
    if (q.includes('البريد') || q.includes('ايميل') || q.includes('email')) {
      return driver.email ? `بريد السائق ${driver.name}: ${driver.email}` : `لا يوجد بريد إلكتروني للسائق ${driver.name}.`;
    }
    if (q.includes('الحالة')) {
      return `حالة السائق ${driver.name}: ${driver.status || 'غير محددة'}`;
    }
  }

  return null;
}

function tryDirectAnswer(message, searchResults) {
  const q = String(message || '').toLowerCase();
  if (!searchResults) return null;

  const vehicles = Array.isArray(searchResults.vehicles) ? searchResults.vehicles : [];
  const drivers = Array.isArray(searchResults.drivers) ? searchResults.drivers : [];
  const matchedTerm = String(searchResults.matchedTerm || '').trim();

  const bestVehicle =
    vehicles.find(v => matchedTerm && String(v.plate_number || '').includes(matchedTerm)) ||
    vehicles.find(v => matchedTerm && String(v.model || '').toLowerCase().includes(matchedTerm.toLowerCase())) ||
    (vehicles.length === 1 ? vehicles[0] : null);

  const bestDriver =
    drivers.find(d => matchedTerm && String(d.email || '').toLowerCase().includes(matchedTerm.toLowerCase())) ||
    drivers.find(d => matchedTerm && String(d.name || '').includes(matchedTerm)) ||
    (drivers.length === 1 ? drivers[0] : null);

  if (bestVehicle) {
    const plate = bestVehicle.plate_number || '';
    const model = bestVehicle.model || '';
    const year = bestVehicle.year || '';
    const driverName = bestVehicle.driver_name || null;
    const deptName = bestVehicle.department_name || null;

    if (q.includes('اسم') && q.includes('المركبة')) {
      return `المركبة: ${plate} - ${model}${year ? ` (${year})` : ''}`;
    }
    if (q.includes('نوع') && (q.includes('المركبة') || q.includes('السيارة'))) {
      return `نوع المركبة ${plate}: ${bestVehicle.type || 'غير محدد'}`;
    }
    if (q.includes('السائق') || q.includes('المعين')) {
      return driverName ? `السائق المعين للمركبة ${plate}: ${driverName}` : `لا يوجد سائق مُعين للمركبة ${plate}.`;
    }
    if (q.includes('الفرع') || q.includes('القسم') || q.includes('الإدارة')) {
      return deptName ? `الفرع الخاص بالمركبة ${plate}: ${deptName}` : `الفرع الخاص بالمركبة ${plate} غير معروف.`;
    }
    if (q.includes('الحالة')) {
      return `حالة المركبة ${plate}: ${bestVehicle.status || 'غير محددة'}`;
    }
  }

  if (bestDriver) {
    if (q.includes('البريد') || q.includes('ايميل') || q.includes('email')) {
      return bestDriver.email ? `بريد السائق ${bestDriver.name}: ${bestDriver.email}` : `لا يوجد بريد إلكتروني للسائق ${bestDriver.name}.`;
    }
    if (q.includes('الرخص') || q.includes('license')) {
      return `رقم رخصة السائق ${bestDriver.name}: ${bestDriver.license_number || 'غير متاح'}`;
    }
    if (q.includes('الحالة')) {
      return `حالة السائق ${bestDriver.name}: ${bestDriver.status || 'غير محددة'}`;
    }
  }

  return null;
}

function trySummaryAnswer(message, context) {
  const q = String(message || '').toLowerCase();
  const stats = context?.stats || {};
  const recent = context?.recent || {};
  if (!stats || Object.keys(stats).length === 0) return null;

  if (/(اسماء|أسماء|مين|من).*(سائق|السائقين)|السائقين.*(الموجودين|المتاحين)/i.test(q)) {
    const list = Array.isArray(recent?.drivers) ? recent.drivers.slice(0, 8) : [];
    if (!list.length) return 'لا يوجد سائقين مسجلين حاليًا.';
    return `السائقين الموجودين حاليًا:\n- ${list.map(d => d.name || 'غير معروف').join('\n- ')}`;
  }

  if (/(اسماء|أسماء|مين|من).*(مركب|سيار)|المركبات.*(الموجودة|المتاحة)/i.test(q)) {
    const list = Array.isArray(recent?.vehicles) ? recent.vehicles.slice(0, 8) : [];
    if (!list.length) return 'لا توجد مركبات مسجلة حاليًا.';
    return `المركبات الموجودة حاليًا:\n- ${list.map(v => `${v.plate_number || 'بدون لوحة'} - ${v.model || 'غير محدد'}`).join('\n- ')}`;
  }

  if (/اجمالي|إجمالي|عدد/.test(q) && /مركب|سيار/.test(q)) {
    return `إجمالي المركبات المتاحة حاليًا: ${Number(stats?.vehicles?.total || 0)} مركبة.`;
  }
  if (/اجمالي|إجمالي|عدد/.test(q) && /سائق/.test(q)) {
    return `إجمالي السائقين المتاحين حاليًا: ${Number(stats?.drivers?.total || 0)} سائق.`;
  }
  if (/اجمالي|إجمالي|عدد/.test(q) && /رحل/.test(q)) {
    return `إجمالي الرحلات المسجلة: ${Number(stats?.trips?.total || 0)} رحلة.`;
  }
  if (/اجمالي|إجمالي|عدد/.test(q) && /صيان/.test(q)) {
    return `إجمالي سجلات الصيانة: ${Number(stats?.maintenance?.total || 0)} سجل.`;
  }
  if (/اجمالي|إجمالي|عدد/.test(q) && /مستند/.test(q)) {
    return `إجمالي المستندات المسجلة: ${Number(stats?.documents?.total || 0)} مستند.`;
  }
  if (/وقود|تكلف/.test(q)) {
    return `إجمالي سجلات الوقود: ${Number(stats?.fuel?.total || 0)} سجل، وإجمالي التكلفة: ${Number(stats?.fuel?.totalCost || 0)}.`;
  }

  return null;
}

function isMutationRequest(message) {
  const q = String(message || '').toLowerCase();
  return /(اضف|أضف|انشئ|أنشئ|عدل|حد[ّثث]|غي[ّيرر]|احذف|امسح|assign|create|update|delete)/i.test(q);
}

function extractProviderReply(text) {
  let reply = String(text || '');
  try {
    const parsed = JSON.parse(reply);
    if (typeof parsed?.response === 'string' && parsed.response.trim()) return parsed.response;
    if (typeof parsed?.message === 'string' && parsed.message.trim()) return parsed.message;
    if (typeof parsed?.content === 'string' && parsed.content.trim()) return parsed.content;
    if (typeof parsed?.result === 'string' && parsed.result.trim()) return parsed.result;
    return JSON.stringify(parsed);
  } catch (_) {
    return reply;
  }
}

async function getMutationPlanFromAi({ message, context, history, apiKey }) {
  const plannerPrompt = [
    'You are a strict JSON planner for database mutations.',
    'Return ONLY JSON with shape:',
    '{"action":"create_vehicle|create_driver|update_vehicle_status|update_driver_status|delete_vehicle|delete_driver|assign_driver_to_vehicle|none","params":{...},"explanation":"...","uiAction":{"route":"...","target":"..."}}',
    'Never return markdown or prose. If unclear, return {"action":"none","params":{},"explanation":"..."}',
  ].join(' ');
  const fullPrompt = `${plannerPrompt}\n\n[CONTEXT]\n${JSON.stringify(context)}\n\n[CHAT_HISTORY]\n${JSON.stringify(history || [])}\n\n[USER_QUESTION]\n${message}`;
  const providerUrl = `https://ai.aurtmix.xyz/AutoSelect/${encodeURIComponent(fullPrompt)}?key=${encodeURIComponent(apiKey)}`;
  const providerResponse = await fetch(providerUrl);
  const providerText = await providerResponse.text();
  if (!providerResponse.ok) {
    throw new Error(`AI planner error: ${providerResponse.status}`);
  }
  const raw = extractProviderReply(providerText);
  const jsonText = String(raw || '').trim().replace(/^```json/i, '').replace(/^```/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(jsonText);
  return parsed && typeof parsed === 'object' ? parsed : { action: 'none', params: {} };
}

async function executeMutationPlan(plan) {
  const action = String(plan?.action || 'none');
  const params = plan?.params && typeof plan.params === 'object' ? plan.params : {};

  if (action === 'create_vehicle') {
    const id = uuidv4();
    const plate_number = String(params.plate_number || '').trim();
    const type = String(params.type || 'sedan').trim();
    const model = String(params.model || '').trim();
    const year = Number(params.year || new Date().getFullYear());
    const fuel_type = String(params.fuel_type || 'بنزين').trim();
    const status = String(params.status || 'active').trim();
    if (!plate_number || !model) throw new Error('create_vehicle requires plate_number and model');
    await runExecute(
      `INSERT INTO vehicles (id, plate_number, type, model, year, status, fuel_type, current_mileage, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))`,
      [id, plate_number, type, model, year, status, fuel_type, Number(params.current_mileage || 0)]
    );
    return { reply: `تم إضافة المركبة ${plate_number} بنجاح.`, uiAction: { route: '/المركبات', target: 'vehicles_table' } };
  }

  if (action === 'create_driver') {
    const id = uuidv4();
    const name = String(params.name || '').trim();
    const license_number = String(params.license_number || '').trim();
    if (!name || !license_number) throw new Error('create_driver requires name and license_number');
    await runExecute(
      `INSERT INTO drivers (id, name, license_number, license_expiry, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))`,
      [id, name, license_number, params.license_expiry || '2030-12-31', String(params.status || 'active')]
    );
    return { reply: `تم إضافة السائق ${name} بنجاح.`, uiAction: { route: '/السائقين', target: 'drivers_table' } };
  }

  if (action === 'update_vehicle_status') {
    const idOrPlate = String(params.id || params.plate_number || '').trim();
    const status = String(params.status || '').trim();
    if (!idOrPlate || !status) throw new Error('update_vehicle_status requires id/plate_number and status');
    await runExecute(
      `UPDATE vehicles
       SET status = ?, updated_at = (SELECT CURRENT_TIMESTAMP)
       WHERE id = ? OR plate_number = ?`,
      [status, idOrPlate, idOrPlate]
    );
    return { reply: `تم تحديث حالة المركبة إلى ${status}.`, uiAction: { route: '/المركبات', target: 'vehicles_table' } };
  }

  if (action === 'update_driver_status') {
    const idOrEmail = String(params.id || params.email || '').trim();
    const status = String(params.status || '').trim();
    if (!idOrEmail || !status) throw new Error('update_driver_status requires id/email and status');
    await runExecute(
      `UPDATE drivers
       SET status = ?, updated_at = (SELECT CURRENT_TIMESTAMP)
       WHERE id = ? OR email = ?`,
      [status, idOrEmail, idOrEmail]
    );
    return { reply: `تم تحديث حالة السائق إلى ${status}.`, uiAction: { route: '/السائقين', target: 'drivers_table' } };
  }

  if (action === 'delete_vehicle') {
    const idOrPlate = String(params.id || params.plate_number || '').trim();
    if (!idOrPlate) throw new Error('delete_vehicle requires id/plate_number');
    await runExecute('DELETE FROM vehicles WHERE id = ? OR plate_number = ?', [idOrPlate, idOrPlate]);
    return { reply: 'تم حذف المركبة بنجاح.', uiAction: { route: '/المركبات', target: 'vehicles_table' } };
  }

  if (action === 'delete_driver') {
    const idOrEmail = String(params.id || params.email || '').trim();
    if (!idOrEmail) throw new Error('delete_driver requires id/email');
    await runExecute('DELETE FROM drivers WHERE id = ? OR email = ?', [idOrEmail, idOrEmail]);
    return { reply: 'تم حذف السائق بنجاح.', uiAction: { route: '/السائقين', target: 'drivers_table' } };
  }

  if (action === 'assign_driver_to_vehicle') {
    const driverId = String(params.driver_id || '').trim();
    const vehicleId = String(params.vehicle_id || '').trim();
    if (!driverId || !vehicleId) throw new Error('assign_driver_to_vehicle requires driver_id and vehicle_id');
    await runExecute(
      `UPDATE vehicles SET assigned_driver_id = ?, updated_at = (SELECT CURRENT_TIMESTAMP) WHERE id = ?`,
      [driverId, vehicleId]
    );
    await runExecute(
      `UPDATE drivers SET assigned_vehicle_id = ?, updated_at = (SELECT CURRENT_TIMESTAMP) WHERE id = ?`,
      [vehicleId, driverId]
    );
    return { reply: 'تم تعيين السائق للمركبة بنجاح.', uiAction: { route: '/المركبات', target: 'vehicles_table' } };
  }

  return { reply: null, uiAction: null };
}

// Test database connection
app.get('/api/health', async (req, res) => {
  try {
    if (!isConfigured) {
      return res.json({ status: 'OK', message: 'Database not configured. Running in API-only mode.' });
    }
    await runSingle('SELECT 1 as test');
    res.json({ status: 'OK', message: 'Database connected successfully' });
  } catch (error) {
    res.json({ status: 'DEGRADED', message: 'Database connection failed. API fallback mode is active.', details: error.message });
  }
});

// Chatbot endpoint: answers questions using live system data context.
app.post('/api/chatbot', async (req, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];
    const actorRole = String(req.body?.actor?.role || '').toLowerCase();
    if (!message) {
      return res.status(400).json({ error: 'message is required' });
    }

    const intent = detectIntent(message);
    const uiAction = detectUiAction(message);
    const apiKey = process.env.AI_CHATBOT_API_KEY || 'ya3koob0001';

    if (isMutationRequest(message)) {
      if (actorRole !== ROLE_ADMIN) {
        return res.status(403).json(makeChatResponse({
          answerText: 'تنفيذ تعديل البيانات متاح فقط لحساب admin.',
          answerType: CHATBOT_ANSWER_TYPES.CLARIFICATION,
          confidence: CHATBOT_CONFIDENCE.HIGH,
          sources: ['permission_guard'],
          meta: { intent, uiAction },
        }));
      }
      const contextForAction = await buildChatbotContext();
      let mutationPlan;
      try {
        mutationPlan = await getMutationPlanFromAi({ message, context: contextForAction, history, apiKey });
      } catch (error) {
        return res.status(502).json(makeChatResponse({
          answerText: 'حصلت مشكلة في تحليل أمر التعديل. حاول صياغة الطلب بشكل أوضح.',
          answerType: CHATBOT_ANSWER_TYPES.CLARIFICATION,
          confidence: CHATBOT_CONFIDENCE.MEDIUM,
          sources: ['ai_planner'],
          meta: { intent, uiAction },
        }));
      }
      try {
        const execution = await executeMutationPlan(mutationPlan);
        if (!execution?.reply) {
          return res.json(makeChatResponse({
            answerText: 'الطلب محتاج تفاصيل أكتر للتنفيذ (مثال: رقم اللوحة أو معرف السائق).',
            answerType: CHATBOT_ANSWER_TYPES.CLARIFICATION,
            confidence: CHATBOT_CONFIDENCE.MEDIUM,
            sources: ['ai_planner', 'mutation_executor'],
            meta: { intent, uiAction: mutationPlan?.uiAction || uiAction },
          }));
        }
        return res.json(makeChatResponse({
          answerText: execution.reply,
          answerType: CHATBOT_ANSWER_TYPES.DIRECT_LOOKUP,
          confidence: CHATBOT_CONFIDENCE.HIGH,
          sources: ['ai_planner', 'mutation_executor'],
          meta: { intent, uiAction: execution.uiAction || mutationPlan?.uiAction || uiAction },
        }));
      } catch (error) {
        return res.status(400).json(makeChatResponse({
          answerText: `تعذّر تنفيذ التعديل: ${error.message}`,
          answerType: CHATBOT_ANSWER_TYPES.CLARIFICATION,
          confidence: CHATBOT_CONFIDENCE.HIGH,
          sources: ['mutation_executor'],
          meta: { intent, uiAction: mutationPlan?.uiAction || uiAction },
        }));
      }
    }

    const conversational = tryConversationalReply(message);
    if (conversational) {
      return res.json(makeChatResponse({
        answerText: conversational,
        answerType: CHATBOT_ANSWER_TYPES.DIRECT_LOOKUP,
        confidence: CHATBOT_CONFIDENCE.HIGH,
        sources: ['smalltalk_rules'],
        meta: { intent, uiAction },
      }));
    }

    const context = await buildChatbotContext();
    const summaryDirect = trySummaryAnswer(message, context);
    if (summaryDirect) {
      return res.json(makeChatResponse({
        answerText: summaryDirect,
        answerType: CHATBOT_ANSWER_TYPES.DIRECT_LOOKUP,
        confidence: CHATBOT_CONFIDENCE.HIGH,
        sources: ['buildChatbotContext.stats'],
        meta: { intent, uiAction },
      }));
    }
    const terms = extractSearchTerms(message);
    const lookup = await lookupSingleByTerm(terms[0]).catch(() => ({}));
    const directFromLookup = tryDirectAnswerFromLookup(message, lookup);
    if (directFromLookup) {
      return res.json(makeChatResponse({
        answerText: directFromLookup,
        answerType: CHATBOT_ANSWER_TYPES.DIRECT_LOOKUP,
        confidence: CHATBOT_CONFIDENCE.HIGH,
        sources: ['lookupSingleByTerm'],
        meta: { intent, matchedTerm: terms[0] || null, uiAction },
      }));
    }
    const searchResults = await searchDatabase(terms);
    const direct = tryDirectAnswer(message, searchResults);
    if (direct) {
      return res.json(makeChatResponse({
        answerText: direct,
        answerType: CHATBOT_ANSWER_TYPES.RETRIEVAL_SUMMARY,
        confidence: CHATBOT_CONFIDENCE.HIGH,
        sources: ['searchDatabase', 'direct_templates'],
        meta: { intent, matchedTerm: searchResults?.matchedTerm || null, uiAction },
      }));
    }

    const hasAnyMatch = ['vehicles', 'drivers', 'trips', 'maintenance', 'fuel', 'documents']
      .some((key) => Array.isArray(searchResults?.[key]) && searchResults[key].length > 0);

    if ((intent === 'vehicle_specific' || intent === 'driver_specific' || intent === 'ops_specific') && !hasAnyMatch) {
      return res.json(makeChatResponse({
        answerText: 'محتاج منك معلومة تحديد أكثر (مثلاً رقم اللوحة، اسم السائق، أو رقم المستند) علشان أقدر أجاوبك بدقة.',
        answerType: CHATBOT_ANSWER_TYPES.CLARIFICATION,
        confidence: CHATBOT_CONFIDENCE.LOW,
        sources: ['searchDatabase'],
        meta: { intent, matchedTerm: terms[0] || null, uiAction },
      }));
    }
    const systemPrompt = [
      'You are an Arabic assistant for a vehicle management system. Speak naturally in Egyptian Arabic when suitable.',
      'Give concise, direct answers first, then brief details.',
      'If user asks about a specific entity (vehicle/driver/trip/document), prioritize exact values from SEARCH_RESULTS.',
      'Never invent data. If something is missing, state that clearly and suggest the exact field/question needed.',
      'When user asks for lists, use short bullet points.',
      'When user asks for a count/summary, provide numeric totals from CONTEXT stats.',
    ].join(' ');
    const fullPrompt = `${systemPrompt}\n\n[CONTEXT]\n${JSON.stringify(context)}\n\n[SEARCH_TERMS]\n${JSON.stringify(terms)}\n\n[SEARCH_RESULTS]\n${JSON.stringify(searchResults)}\n\n[CHAT_HISTORY]\n${JSON.stringify(history)}\n\n[USER_QUESTION]\n${message}`;
    const providerUrl = `https://ai.aurtmix.xyz/AutoSelect/${encodeURIComponent(fullPrompt)}?key=${encodeURIComponent(apiKey)}`;

    const providerResponse = await fetch(providerUrl);
    const providerText = await providerResponse.text();

    if (!providerResponse.ok) {
      return res.status(502).json({ error: 'AI provider error', details: providerText });
    }
    const reply = extractProviderReply(providerText);

    return res.json(makeChatResponse({
      answerText: reply,
      answerType: CHATBOT_ANSWER_TYPES.LLM_REASONED,
      confidence: hasAnyMatch ? CHATBOT_CONFIDENCE.MEDIUM : CHATBOT_CONFIDENCE.LOW,
      sources: ['ai.aurtmix.xyz', 'searchDatabase', 'buildChatbotContext'],
      meta: { intent, matchedTerm: terms[0] || null, uiAction },
    }));
  } catch (error) {
    console.error('Chatbot error:', error);
    return res.status(500).json({ error: 'Failed to generate chatbot response' });
  }
});

// Auth: simple email/password login
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const user = await runSingle(
      `SELECT id, name, email, role, avatar, status 
       FROM users 
       WHERE email = ? AND password = ?`,
      [email, password]
    );
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (user.status && user.status !== 'active') {
      return res.status(403).json({ error: 'User is not active' });
    }
    return res.json({ user: normalizeUserRole(user) });
  } catch (error) {
    console.error('Error during login:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Users CRUD
app.get('/api/users', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery('SELECT id, name, email, role, status, avatar, created_at, updated_at FROM users ORDER BY name');
    res.json(rows.map(normalizeUserRole));
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

app.post('/api/users', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const { id, name, email, password, role, status } = req.body;
    const normalizedRole = normalizeRole(role);
    const userId = id || require('uuid').v4();
    await runExecute(
      `INSERT INTO users (id, name, email, password, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))`,
      [userId, name, email, password, normalizedRole, status || 'active']
    );
    res.status(201).json({ id: userId, message: 'User created successfully' });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

app.put('/api/users/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const { name, email, password, role, status, avatar } = req.body;
    const normalizedRole = role === undefined ? null : normalizeRole(role);
    // Build dynamic update allowing nullable password/avatar updates
    await runExecute(
      `UPDATE users SET 
         name = ISNULL(?, name),
         email = ISNULL(?, email),
         password = ISNULL(?, password),
         role = ISNULL(?, role),
         status = ISNULL(?, status),
         avatar = ISNULL(?, avatar),
         updated_at = (SELECT CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [name ?? null, email ?? null, password ?? null, normalizedRole, status ?? null, avatar ?? null, req.params.id]
    );
    res.json({ message: 'User updated successfully' });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

app.delete('/api/users/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Get all vehicles
app.get('/api/vehicles', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT v.*, d.name as driver_name, dept.name as department_name
      FROM vehicles v
      LEFT JOIN drivers d ON v.assigned_driver_id = d.id
      LEFT JOIN departments dept ON v.department_id = dept.id
      ORDER BY v.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching vehicles:', error);
    if (isDbUnavailableError(error)) return res.json([]);
    res.status(500).json({ error: 'Failed to fetch vehicles' });
  }
});

// Get vehicle by ID
app.get('/api/vehicles/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Vehicle not found' });
    const rows = await runQuery(`
      SELECT v.*, d.name as driver_name, dept.name as department_name
      FROM vehicles v
      LEFT JOIN drivers d ON v.assigned_driver_id = d.id
      LEFT JOIN departments dept ON v.department_id = dept.id
      WHERE v.id = ?
    `, [req.params.id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching vehicle:', error);
    res.status(500).json({ error: 'Failed to fetch vehicle' });
  }
});

// Create new vehicle
app.post('/api/vehicles', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const vehicleId = uuidv4();
    const { 
      plate_number, type, model, year, color, vin, fuel_type, 
      current_mileage, department_id, registration_expiry, insurance_expiry,
      last_service_date, next_service_due
    } = req.body;
    
    // Ensure department exists if provided
    await ensureDepartmentExists(department_id, req.body.department_name);

    // Helper function to convert empty strings and invalid dates to null
    const processDateValue = (value) => {
      if (value === '' || value === undefined || value === null) {
        return null;
      }
      
      // Check if the date string is valid
      if (typeof value === 'string') {
        // Check for invalid date patterns like "111111-11-11"
        if (value.match(/^\d{6}-\d{2}-\d{2}$/) || value === '111111-11-11') {
          return null;
        }
        
        // Try to parse the date
        const parsedDate = new Date(value);
        if (isNaN(parsedDate.getTime())) {
          return null;
        }
        
        // Check if year is reasonable (between 1900 and 2100)
        const year = parsedDate.getFullYear();
        if (year < 1900 || year > 2100) {
          return null;
        }
      }
      
      return value;
    };

    // Convert empty strings to null for date fields
    const processedData = {
      plate_number,
      type,
      model,
      year,
      color,
      vin,
      fuel_type,
      current_mileage,
      department_id,
      registration_expiry: processDateValue(registration_expiry),
      insurance_expiry: processDateValue(insurance_expiry),
      last_service_date: processDateValue(last_service_date),
      next_service_due: processDateValue(next_service_due)
    };

    await runExecute(`
      INSERT INTO vehicles (id, plate_number, type, model, year, color, vin, 
      fuel_type, current_mileage, department_id, registration_expiry, insurance_expiry,
      last_service_date, next_service_due)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [vehicleId, processedData.plate_number, processedData.type, processedData.model, 
        processedData.year, processedData.color, processedData.vin, processedData.fuel_type, 
        processedData.current_mileage, processedData.department_id, processedData.registration_expiry, 
        processedData.insurance_expiry, processedData.last_service_date, processedData.next_service_due]);

    res.status(201).json({ id: vehicleId, message: 'Vehicle created successfully' });
  } catch (error) {
    console.error('Error creating vehicle:', error);
    res.status(500).json({ error: 'Failed to create vehicle' });
  }
});

// Update vehicle
app.put('/api/vehicles/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    
    // Log the incoming request body for debugging
    console.log('Updating vehicle with ID:', req.params.id);
    console.log('Request body:', JSON.stringify(req.body, null, 2));
    
    const {
      plate_number, type, model, year, color, vin, status, fuel_type,
      current_mileage, assigned_driver_id, department_id, registration_expiry, insurance_expiry,
      last_service_date, next_service_due
    } = req.body;

    await ensureDepartmentExists(department_id, req.body.department_name);

    // Helper function to convert empty strings and invalid dates to null
    const processDateValue = (value) => {
      if (value === '' || value === undefined || value === null) {
        return null;
      }
      
      // Check if the date string is valid
      if (typeof value === 'string') {
        // Check for invalid date patterns like "111111-11-11"
        if (value.match(/^\d{6}-\d{2}-\d{2}$/) || value === '111111-11-11') {
          return null;
        }
        
        // Try to parse the date
        const parsedDate = new Date(value);
        if (isNaN(parsedDate.getTime())) {
          return null;
        }
        
        // Check if year is reasonable (between 1900 and 2100)
        const year = parsedDate.getFullYear();
        if (year < 1900 || year > 2100) {
          return null;
        }
      }
      
      return value;
    };

    // Convert empty strings to null for date fields
    const processedData = {
      plate_number,
      type,
      model,
      year,
      color,
      vin,
      status,
      fuel_type,
      current_mileage,
      assigned_driver_id: assigned_driver_id || null,
      department_id,
      registration_expiry: processDateValue(registration_expiry),
      insurance_expiry: processDateValue(insurance_expiry),
      last_service_date: processDateValue(last_service_date),
      next_service_due: processDateValue(next_service_due)
    };

    console.log('Processed data:', JSON.stringify(processedData, null, 2));

    await runExecute(`
      UPDATE vehicles SET plate_number = ?, type = ?, model = ?, year = ?, color = ?,
      vin = ?, status = ?, fuel_type = ?, current_mileage = ?, assigned_driver_id = ?,
      department_id = ?, registration_expiry = ?, insurance_expiry = ?, last_service_date = ?, 
      next_service_due = ?, updated_at = (SELECT CURRENT_TIMESTAMP)
      WHERE id = ?
    `, [processedData.plate_number, processedData.type, processedData.model, processedData.year, 
        processedData.color, processedData.vin, processedData.status, processedData.fuel_type,
        processedData.current_mileage, processedData.assigned_driver_id, processedData.department_id, 
        processedData.registration_expiry, processedData.insurance_expiry, processedData.last_service_date, 
        processedData.next_service_due, req.params.id]);

    res.json({ message: 'Vehicle updated successfully' });
  } catch (error) {
    console.error('Error updating vehicle:', error);
    res.status(500).json({ error: 'Failed to update vehicle' });
  }
});

// Delete vehicle (handle dependencies first)
app.delete('/api/vehicles/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const vehicleId = req.params.id;

    // Clear references and delete dependent records to satisfy FK constraints
    await runExecute('UPDATE drivers SET assigned_vehicle_id = NULL WHERE assigned_vehicle_id = ?', [vehicleId]);
    await runExecute('DELETE FROM trips WHERE vehicle_id = ?', [vehicleId]);
    await runExecute('DELETE FROM fuel_records WHERE vehicle_id = ?', [vehicleId]);
    await runExecute('DELETE FROM maintenance_records WHERE vehicle_id = ?', [vehicleId]);
    await runExecute('DELETE FROM documents WHERE vehicle_id = ?', [vehicleId]);

    // Now delete the vehicle
    await runExecute('DELETE FROM vehicles WHERE id = ?', [vehicleId]);

    res.json({ message: 'Vehicle deleted successfully' });
  } catch (error) {
    console.error('Error deleting vehicle:', error);
    res.status(500).json({ error: 'Failed to delete vehicle' });
  }
});

// Get all drivers
app.get('/api/drivers', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT d.*, v.plate_number as assigned_vehicle_plate, dept.name as department_name
      FROM drivers d
      LEFT JOIN vehicles v ON d.assigned_vehicle_id = v.id
      LEFT JOIN departments dept ON d.department_id = dept.id
      ORDER BY d.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching drivers:', error);
    res.status(500).json({ error: 'Failed to fetch drivers' });
  }
});

// Get driver by ID
app.get('/api/drivers/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Driver not found' });
    const rows = await runQuery(`
      SELECT d.*, v.plate_number as assigned_vehicle_plate, dept.name as department_name
      FROM drivers d
      LEFT JOIN vehicles v ON d.assigned_vehicle_id = v.id
      LEFT JOIN departments dept ON d.department_id = dept.id
      WHERE d.id = ?
    `, [req.params.id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Driver not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching driver:', error);
    res.status(500).json({ error: 'Failed to fetch driver' });
  }
});

// Create new driver
app.post('/api/drivers', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const driverId = uuidv4();
    const {
      name, license_number, license_expiry, contact_number, email,
      department_id, hire_date, emergency_contact_name, emergency_contact_phone,
      emergency_contact_relationship
    } = req.body;

    await ensureDepartmentExists(department_id, req.body.department_name);

    await runExecute(`
      INSERT INTO drivers (id, name, license_number, license_expiry, contact_number, email,
      department_id, hire_date, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [driverId, name, license_number, license_expiry, contact_number, email,
        department_id, hire_date, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship]);

    res.status(201).json({ id: driverId, message: 'Driver created successfully' });
  } catch (error) {
    console.error('Error creating driver:', error);
    res.status(500).json({ error: 'Failed to create driver' });
  }
});

// Update driver
app.put('/api/drivers/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const {
      name, license_number, license_expiry, contact_number, email, status,
      assigned_vehicle_id, department_id, emergency_contact_name, emergency_contact_phone,
      emergency_contact_relationship, rating, violations
    } = req.body;

    await ensureDepartmentExists(department_id, req.body.department_name);

    await runExecute(`
      UPDATE drivers SET name = ?, license_number = ?, license_expiry = ?, contact_number = ?,
      email = ?, status = ?, assigned_vehicle_id = ?, department_id = ?, emergency_contact_name = ?,
      emergency_contact_phone = ?, emergency_contact_relationship = ?, rating = ?, violations = ?,
      updated_at = (SELECT CURRENT_TIMESTAMP) WHERE id = ?
    `, [name, license_number, license_expiry, contact_number, email, status,
        assigned_vehicle_id, department_id, emergency_contact_name, emergency_contact_phone,
        emergency_contact_relationship, rating, violations, req.params.id]);

    res.json({ message: 'Driver updated successfully' });
  } catch (error) {
    console.error('Error updating driver:', error);
    res.status(500).json({ error: 'Failed to update driver' });
  }
});

// Delete driver
app.delete('/api/drivers/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM drivers WHERE id = ?', [req.params.id]);
    res.json({ message: 'Driver deleted successfully' });
  } catch (error) {
    console.error('Error deleting driver:', error);
    res.status(500).json({ error: 'Failed to delete driver' });
  }
});

// Get all trips
app.get('/api/trips', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT t.*, v.plate_number as vehicle_plate, d.name as driver_name, dept.name as department_name
      FROM trips t
      LEFT JOIN vehicles v ON t.vehicle_id = v.id
      LEFT JOIN drivers d ON t.driver_id = d.id
      LEFT JOIN departments dept ON t.department_id = dept.id
      ORDER BY t.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching trips:', error);
    res.status(500).json({ error: 'Failed to fetch trips' });
  }
});

// Get trip by ID
app.get('/api/trips/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Trip not found' });
    const rows = await runQuery(`
      SELECT t.*, v.plate_number as vehicle_plate, d.name as driver_name, dept.name as department_name
      FROM trips t
      LEFT JOIN vehicles v ON t.vehicle_id = v.id
      LEFT JOIN drivers d ON t.driver_id = d.id
      LEFT JOIN departments dept ON t.department_id = dept.id
      WHERE t.id = ?
    `, [req.params.id]);
    
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching trip:', error);
    res.status(500).json({ error: 'Failed to fetch trip' });
  }
});

// Create new trip
app.post('/api/trips', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const tripId = uuidv4();
    const {
      vehicle_id, driver_id, start_time, start_location, end_location,
      purpose, department_id, passengers, notes, companions, startOdometer
    } = req.body;

    await ensureDepartmentExists(department_id, req.body.department_name);

    await runExecute(`
      INSERT INTO trips (id, vehicle_id, driver_id, start_time, start_location, end_location,
      purpose, department_id, passengers, notes, companions, start_odometer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [tripId, vehicle_id, driver_id, start_time, start_location, end_location,
        purpose, department_id, passengers, notes, companions, startOdometer]);

    res.status(201).json({ id: tripId, message: 'Trip created successfully' });
  } catch (error) {
    console.error('Error creating trip:', error);
    res.status(500).json({ error: 'Failed to create trip' });
  }
});

// Update trip
app.put('/api/trips/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const {
      vehicle_id, driver_id, start_time, end_time, start_location, end_location,
      status, distance, purpose, fuel_consumed, notes, department_id, passengers, companions, startOdometer
    } = req.body;

    await ensureDepartmentExists(department_id, req.body.department_name);

    await runExecute(`
      UPDATE trips SET vehicle_id = ?, driver_id = ?, start_time = ?, end_time = ?,
      start_location = ?, end_location = ?, status = ?, distance = ?, purpose = ?,
      fuel_consumed = ?, notes = ?, department_id = ?, passengers = ?, companions = ?, start_odometer = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `, [vehicle_id, driver_id, start_time, end_time, start_location, end_location,
        status, distance, purpose, fuel_consumed, notes, department_id, passengers, companions, startOdometer, req.params.id]);

    res.json({ message: 'Trip updated successfully' });
  } catch (error) {
    console.error('Error updating trip:', error);
    res.status(500).json({ error: 'Failed to update trip' });
  }
});

// Delete trip
app.delete('/api/trips/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM trips WHERE id = ?', [req.params.id]);
    res.json({ message: 'Trip deleted successfully' });
  } catch (error) {
    console.error('Error deleting trip:', error);
    res.status(500).json({ error: 'Failed to delete trip' });
  }
});

// Get all departments
app.get('/api/departments', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery('SELECT * FROM departments ORDER BY name');
    res.json(rows);
  } catch (error) {
    console.error('Error fetching departments:', error);
    res.status(500).json({ error: 'Failed to fetch departments' });
  }
});

// Notifications: upcoming expirations (within 30 days) and overdue
app.get('/api/notifications', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);

    const driversSoon = await runQuery(
      `SELECT id, name, license_expiry
       FROM drivers
       WHERE license_expiry IS NOT NULL
         AND DATEDIFF(DAY, GETDATE(), license_expiry) BETWEEN 0 AND 30`
    );
    const driversOverdue = await runQuery(
      `SELECT id, name, license_expiry
       FROM drivers
       WHERE license_expiry IS NOT NULL
         AND license_expiry < GETDATE()`
    );

    const vehiclesRegSoon = await runQuery(
      `SELECT id, plate_number, registration_expiry
       FROM vehicles
       WHERE registration_expiry IS NOT NULL
         AND DATEDIFF(DAY, GETDATE(), registration_expiry) BETWEEN 0 AND 30`
    );
    const vehiclesRegOverdue = await runQuery(
      `SELECT id, plate_number, registration_expiry
       FROM vehicles
       WHERE registration_expiry IS NOT NULL
         AND registration_expiry < GETDATE()`
    );

    const vehiclesInsSoon = await runQuery(
      `SELECT id, plate_number, insurance_expiry
       FROM vehicles
       WHERE insurance_expiry IS NOT NULL
         AND DATEDIFF(DAY, GETDATE(), insurance_expiry) BETWEEN 0 AND 30`
    );
    const vehiclesInsOverdue = await runQuery(
      `SELECT id, plate_number, insurance_expiry
       FROM vehicles
       WHERE insurance_expiry IS NOT NULL
         AND insurance_expiry < GETDATE()`
    );

    const notifications = [];
    for (const d of driversSoon) {
      notifications.push({
        id: `driver-soon-${d.id}`,
        entityId: d.id,
        entityType: 'driver',
        type: 'warning',
        title: 'اقتراب انتهاء رخصة السائق',
        message: `رخصة ${d.name} ستنتهي قريبًا`,
        dueDate: d.license_expiry,
      });
    }
    for (const d of driversOverdue) {
      notifications.push({
        id: `driver-overdue-${d.id}`,
        entityId: d.id,
        entityType: 'driver',
        type: 'danger',
        title: 'انتهت رخصة السائق',
        message: `رخصة ${d.name} انتهت`,
        dueDate: d.license_expiry,
      });
    }
    for (const v of vehiclesRegSoon) {
      notifications.push({
        id: `veh-reg-soon-${v.id}`,
        entityId: v.id,
        entityType: 'vehicle',
        type: 'warning',
        title: 'اقتراب انتهاء ترخيص المركبة',
        message: `ترخيص المركبة ${v.plate_number} سينتهي قريبًا`,
        dueDate: v.registration_expiry,
      });
    }
    for (const v of vehiclesRegOverdue) {
      notifications.push({
        id: `veh-reg-overdue-${v.id}`,
        entityId: v.id,
        entityType: 'vehicle',
        type: 'danger',
        title: 'انتهى ترخيص المركبة',
        message: `ترخيص المركبة ${v.plate_number} انتهى`,
        dueDate: v.registration_expiry,
      });
    }
    for (const v of vehiclesInsSoon) {
      notifications.push({
        id: `veh-ins-soon-${v.id}`,
        entityId: v.id,
        entityType: 'vehicle',
        type: 'warning',
        title: 'اقتراب انتهاء التأمين',
        message: `تأمين المركبة ${v.plate_number} سينتهي قريبًا`,
        dueDate: v.insurance_expiry,
      });
    }
    for (const v of vehiclesInsOverdue) {
      notifications.push({
        id: `veh-ins-overdue-${v.id}`,
        entityId: v.id,
        entityType: 'vehicle',
        type: 'danger',
        title: 'انتهى التأمين',
        message: `تأمين المركبة ${v.plate_number} انتهى`,
        dueDate: v.insurance_expiry,
      });
    }

    notifications.sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
    res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    if (isDbUnavailableError(error)) return res.json([]);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// Get dashboard stats
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    if (!isConfigured) {
      return res.json({
        totalVehicles: 0,
        activeVehicles: 0,
        inMaintenanceVehicles: 0,
        inactiveVehicles: 0,
        totalDrivers: 0,
        activeDrivers: 0,
        totalTripsThisMonth: 0,
        totalDistanceThisMonth: 0,
        fuelConsumedThisMonth: 0,
        fuelCostThisMonth: 0,
        maintenanceCostThisMonth: 0,
        fleetUtilization: 0,
        averageFuelEfficiency: 0,
        costPerKilometer: 0,
        upcomingMaintenance: 0,
        expiringDocuments: 0,
        monthlySeries: [],
      });
    }
    const vehicleStats = await runSingle(`
      SELECT 
        COUNT(*) as totalVehicles,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeVehicles,
        SUM(CASE WHEN status = 'maintenance' THEN 1 ELSE 0 END) as inMaintenanceVehicles,
        SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) as inactiveVehicles
      FROM vehicles
    `);

    const driverStats = await runSingle(`
      SELECT 
        COUNT(*) as totalDrivers,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as activeDrivers
      FROM drivers
    `);

    const tripStats = await runSingle(`
      SELECT COUNT(*) as totalTripsThisMonth,
             ISNULL(SUM(distance), 0) as totalDistanceThisMonth,
             ISNULL(SUM(fuel_consumed), 0) as fuelConsumedThisMonth
      FROM trips
      WHERE MONTH(start_time) = MONTH(GETDATE())
        AND YEAR(start_time) = YEAR(GETDATE())
    `);

    const fuelStats = await runSingle(`
      SELECT ISNULL(SUM(cost), 0) as fuelCostThisMonth
      FROM fuel_records
      WHERE MONTH([date]) = MONTH(GETDATE())
        AND YEAR([date]) = YEAR(GETDATE())
    `);

    const maintenanceStats = { maintenanceCostThisMonth: 0 };

    // Build monthly time series for last 6 months including current
    const tripsMonthly = await runQuery(`
      SELECT YEAR(start_time) as y, MONTH(start_time) as m,
             COUNT(*) as tripCount, ISNULL(SUM(distance),0) as distance
      FROM trips
      WHERE start_time >= DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))
        AND start_time <= EOMONTH(GETDATE())
      GROUP BY YEAR(start_time), MONTH(start_time)
    `);
    const fuelMonthly = await runQuery(`
      SELECT YEAR([date]) as y, MONTH([date]) as m,
             ISNULL(SUM(cost),0) as fuelCost
      FROM fuel_records
      WHERE [date] >= DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))
        AND [date] <= EOMONTH(GETDATE())
      GROUP BY YEAR([date]), MONTH([date])
    `);
    const maintenanceMonthly = await runQuery(`
      SELECT YEAR(service_date) as y, MONTH(service_date) as m,
             COUNT(*) as maintenanceCount
      FROM maintenance_records
      WHERE service_date >= DATEADD(MONTH, -5, DATEFROMPARTS(YEAR(GETDATE()), MONTH(GETDATE()), 1))
        AND service_date <= EOMONTH(GETDATE())
      GROUP BY YEAR(service_date), MONTH(service_date)
    `);

    function buildMonthlySeries() {
      const series = [];
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
      for (let i = 0; i < 6; i += 1) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        const y = d.getFullYear();
        const m = d.getMonth() + 1;
        const t = tripsMonthly.find(r => r.y === y && r.m === m) || { tripCount: 0, distance: 0 };
        const f = fuelMonthly.find(r => r.y === y && r.m === m) || { fuelCost: 0 };
        const mn = maintenanceMonthly.find(r => r.y === y && r.m === m) || { maintenanceCount: 0 };
        series.push({ year: y, month: m, tripCount: t.tripCount || 0, distance: t.distance || 0, fuelCost: f.fuelCost || 0, maintenanceCount: mn.maintenanceCount || 0 });
      }
      return series;
    }

    const stats = {
      ...vehicleStats,
      ...driverStats,
      ...tripStats,
      ...fuelStats,
      ...maintenanceStats,
      fleetUtilization: vehicleStats.activeVehicles / vehicleStats.totalVehicles * 100 || 0,
      averageFuelEfficiency: tripStats.totalDistanceThisMonth / tripStats.fuelConsumedThisMonth || 0,
      costPerKilometer: (fuelStats.fuelCostThisMonth + maintenanceStats.maintenanceCostThisMonth) / tripStats.totalDistanceThisMonth || 0,
      monthlySeries: buildMonthlySeries(),
    };

    res.json(stats);
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.json({ ...emptyDashboardStats, fallback: true });
  }
});

// Get fuel records
app.get('/api/fuel-records', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT fr.*, v.plate_number as vehicle_plate, d.name as driver_name
      FROM fuel_records fr
      LEFT JOIN vehicles v ON fr.vehicle_id = v.id
      LEFT JOIN drivers d ON fr.driver_id = d.id
      ORDER BY fr.date DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching fuel records:', error);
    res.status(500).json({ error: 'Failed to fetch fuel records' });
  }
});

// Update fuel record
app.put('/api/fuel-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const {
      vehicle_id, driver_id, date, fuel_amount, fuel_type,
      cost, odometer, remaining_liters, remaining_egp
    } = req.body;

    const fuelAmount = parseRequiredNumber(fuel_amount, 'fuel_amount');
    const fuelType = parseRequiredText(fuel_type, 'fuel_type');
    const fuelCost = parseRequiredNumber(cost, 'cost');
    const odometerValue = parseRequiredNumber(odometer, 'odometer');
    const remainingLiters = parseRequiredNumber(remaining_liters, 'remaining_liters');
    const remainingEgp = parseRequiredNumber(remaining_egp, 'remaining_egp');

    await runExecute(`
      UPDATE fuel_records SET 
        vehicle_id = ?, driver_id = ?, [date] = ?, fuel_amount = ?, fuel_type = ?,
        cost = ?, odometer = ?, remaining_liters = ?, remaining_egp = ?,
        updated_at = (SELECT CURRENT_TIMESTAMP)
      WHERE id = ?
    `, [vehicle_id, driver_id || null, date, fuelAmount, fuelType, fuelCost, odometerValue, remainingLiters, remainingEgp, req.params.id]);

    res.json({ message: 'Fuel record updated successfully' });
  } catch (error) {
    console.error('Error updating fuel record:', error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to update fuel record' });
  }
});

// Delete fuel record
app.delete('/api/fuel-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM fuel_records WHERE id = ?', [req.params.id]);
    res.json({ message: 'Fuel record deleted successfully' });
  } catch (error) {
    console.error('Error deleting fuel record:', error);
    res.status(500).json({ error: 'Failed to delete fuel record' });
  }
});

// Get fuel record by ID
app.get('/api/fuel-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Fuel record not found' });
    const rows = await runQuery(
      `SELECT fr.*, v.plate_number as vehicle_plate, d.name as driver_name
       FROM fuel_records fr
       LEFT JOIN vehicles v ON fr.vehicle_id = v.id
       LEFT JOIN drivers d ON fr.driver_id = d.id
       WHERE fr.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Fuel record not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching fuel record:', error);
    res.status(500).json({ error: 'Failed to fetch fuel record' });
  }
});

// Create fuel record
app.post('/api/fuel-records', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const id = uuidv4();
    const {
      vehicle_id,
      driver_id,
      date,
      fuel_amount,
      fuel_type,
      cost,
      odometer,
      remaining_liters,
      remaining_egp,
    } = req.body;

    const fuelAmount = parseRequiredNumber(fuel_amount, 'fuel_amount');
    const fuelType = parseRequiredText(fuel_type, 'fuel_type');
    const fuelCost = parseRequiredNumber(cost, 'cost');
    const odometerValue = parseRequiredNumber(odometer, 'odometer');
    const remainingLiters = parseRequiredNumber(remaining_liters, 'remaining_liters');
    const remainingEgp = parseRequiredNumber(remaining_egp, 'remaining_egp');

    await runExecute(
      `INSERT INTO fuel_records (
        id, vehicle_id, driver_id, date, fuel_amount, fuel_type, cost, odometer, remaining_liters, remaining_egp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        vehicle_id,
        driver_id ?? null,
        date,
        fuelAmount,
        fuelType,
        fuelCost,
        odometerValue,
        remainingLiters,
        remainingEgp,
      ]
    );

    res.status(201).json({ id, message: 'Fuel record created successfully' });
  } catch (error) {
    console.error('Error creating fuel record:', error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to create fuel record' });
  }
});
// Get maintenance records
app.get('/api/maintenance-records', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT mr.*, v.plate_number as vehicle_plate
      FROM maintenance_records mr
      LEFT JOIN vehicles v ON mr.vehicle_id = v.id
      ORDER BY mr.service_date DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching maintenance records:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance records' });
  }
});

// Get maintenance record by ID
app.get('/api/maintenance-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Maintenance record not found' });
    const rows = await runQuery(
      `SELECT mr.*, v.plate_number as vehicle_plate
       FROM maintenance_records mr
       LEFT JOIN vehicles v ON mr.vehicle_id = v.id
       WHERE mr.id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Maintenance record not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching maintenance record:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance record' });
  }
});

// Create maintenance record
app.post('/api/maintenance-records', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const id = uuidv4();
    const {
      vehicle_id,
      maintenance_type,
      service_date,
      description,
      service_center_type,
      status,
      previous_service_due,
      notes,
      mileage,
    } = req.body;

    const serviceCenterType = validateMaintenanceServiceCenterType(service_center_type);
    const mileageValue = parseOptionalNumber(mileage, 'mileage');

    await runExecute(
      `INSERT INTO maintenance_records (
        id, vehicle_id, maintenance_type, service_date, description,
        service_center_type, status, previous_service_due, notes, mileage
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        vehicle_id,
        maintenance_type,
        service_date || null,
        description,
        serviceCenterType,
        status,
        previous_service_due ?? null,
        notes ?? null,
        mileageValue,
      ]
    );

    res.status(201).json({ id, message: 'Maintenance record created successfully' });
  } catch (error) {
    console.error('Error creating maintenance record:', error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to create maintenance record' });
  }
});

// Update maintenance record
app.put('/api/maintenance-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const id = req.params.id;
    const {
      vehicle_id,
      maintenance_type,
      service_date,
      description,
      service_center_type,
      status,
      previous_service_due,
      notes,
      mileage,
    } = req.body;

    const serviceCenterType = validateMaintenanceServiceCenterType(service_center_type);
    const mileageValue = parseOptionalNumber(mileage, 'mileage');

    await runExecute(
      `UPDATE maintenance_records SET
        vehicle_id = ?,
        maintenance_type = ?,
        service_date = ?,
        description = ?,
        service_center_type = ?,
        status = ?,
        previous_service_due = ?,
        notes = ?,
        mileage = ?,
        updated_at = (SELECT CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [
        vehicle_id,
        maintenance_type,
        service_date || null,
        description,
        serviceCenterType,
        status,
        previous_service_due ?? null,
        notes ?? null,
        mileageValue,
        id,
      ]
    );

    res.json({ message: 'Maintenance record updated successfully' });
  } catch (error) {
    console.error('Error updating maintenance record:', error);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Failed to update maintenance record' });
  }
});

// Delete maintenance record
app.delete('/api/maintenance-records/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM maintenance_records WHERE id = ?', [req.params.id]);
    res.json({ message: 'Maintenance record deleted successfully' });
  } catch (error) {
    console.error('Error deleting maintenance record:', error);
    res.status(500).json({ error: 'Failed to delete maintenance record' });
  }
});

// Service centers
app.get('/api/service-centers', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(
      `SELECT id, name, address, phone, email, is_government_owned, created_at, updated_at
       FROM service_centers
       ORDER BY name`
    );
    res.json(rows);
  } catch (error) {
    console.error('Error fetching service centers:', error);
    res.status(500).json({ error: 'Failed to fetch service centers' });
  }
});

// Create document
app.post('/api/documents', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const id = uuidv4();
    const {
      type,
      vehicle_id,
      driver_id,
      document_number,
      issue_date,
      expiry_date,
      issuing_authority,
      document_url,
      status,
      notes,
    } = req.body;

    await runExecute(
      `INSERT INTO documents (
        id, type, vehicle_id, driver_id, document_number, issue_date, expiry_date,
        issuing_authority, document_url, status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        type,
        vehicle_id ?? null,
        driver_id ?? null,
        document_number ?? null,
        issue_date ?? null,
        expiry_date ?? null,
        issuing_authority ?? null,
        document_url ?? null,
        status || 'active',
        notes ?? null,
      ]
    );

    res.status(201).json({ id, message: 'Document created successfully' });
  } catch (error) {
    console.error('Error creating document:', error);
    res.status(500).json({ error: 'Failed to create document' });
  }
});
// Get documents
app.get('/api/documents', async (req, res) => {
  try {
    if (!isConfigured) return res.json([]);
    const rows = await runQuery(`
      SELECT d.*, v.plate_number as vehicle_plate, dr.name as driver_name
      FROM documents d
      LEFT JOIN vehicles v ON d.vehicle_id = v.id
      LEFT JOIN drivers dr ON d.driver_id = dr.id
      ORDER BY d.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching documents:', error);
    res.status(500).json({ error: 'Failed to fetch documents' });
  }
});

// Get document by ID
app.get('/api/documents/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(404).json({ error: 'Document not found' });
    const rows = await runQuery(
      `SELECT d.*, v.plate_number as vehicle_plate, dr.name as driver_name
       FROM documents d
       LEFT JOIN vehicles v ON d.vehicle_id = v.id
       LEFT JOIN drivers dr ON d.driver_id = dr.id
       WHERE d.id = ?`,
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }
    res.json(rows[0]);
  } catch (error) {
    console.error('Error fetching document:', error);
    res.status(500).json({ error: 'Failed to fetch document' });
  }
});

// Update document
app.put('/api/documents/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    const {
      type,
      vehicle_id,
      driver_id,
      document_number,
      issue_date,
      expiry_date,
      issuing_authority,
      document_url,
      status,
      notes,
    } = req.body;

    await runExecute(
      `UPDATE documents SET
        type = ?,
        vehicle_id = ?,
        driver_id = ?,
        document_number = ?,
        issue_date = ?,
        expiry_date = ?,
        issuing_authority = ?,
        document_url = ?,
        status = ?,
        notes = ?,
        updated_at = (SELECT CURRENT_TIMESTAMP)
       WHERE id = ?`,
      [
        type,
        vehicle_id ?? null,
        driver_id ?? null,
        document_number ?? null,
        issue_date ?? null,
        expiry_date ?? null,
        issuing_authority ?? null,
        document_url ?? null,
        status || 'active',
        notes ?? null,
        req.params.id,
      ]
    );

    res.json({ message: 'Document updated successfully' });
  } catch (error) {
    console.error('Error updating document:', error);
    res.status(500).json({ error: 'Failed to update document' });
  }
});

// Delete document
app.delete('/api/documents/:id', async (req, res) => {
  try {
    if (!isConfigured) return res.status(503).json({ error: 'Database not configured' });
    await runExecute('DELETE FROM documents WHERE id = ?', [req.params.id]);
    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    console.error('Error deleting document:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// Start server
initializeDatabase()
  .then(async () => {
    if (isConfigured) {
      // Migrate any legacy role values to the new two-role model.
      await runExecute(
        `UPDATE users
         SET role = CASE WHEN LOWER(role) = 'admin' THEN 'admin' ELSE 'user' END
         WHERE role IS NULL OR LOWER(role) <> 'admin' OR role <> 'user'`
      );
      await removeMockDataIfPresent();
    }
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Health check: http://10.10.50.220:${PORT}/api/health`);
      try {
        const envStatus = getDbEnvStatus ? getDbEnvStatus() : {};
        console.log('DB env configured:', isConfigured);
        console.log('DB env status:', envStatus);
      } catch (_) {}
    });
  })
  .catch((error) => {
    console.error('Failed to initialize database:', error);
    process.exit(1);
  });

// Optional: auto-seed admin on start if DB configured and flag enabled
(async () => {
  try {
    if (isConfigured && String(process.env.SEED_ADMIN_ON_START).toLowerCase() === 'true') {
      const email = process.env.SEED_ADMIN_EMAIL;
      const password = process.env.SEED_ADMIN_PASSWORD;
      const name = process.env.SEED_ADMIN_NAME || 'Administrator';
      if (!email || !password) {
        console.log('[Auto-Seed] Skipped: SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD missing');
        return;
      }
      console.log(`[Auto-Seed] Ensuring admin exists: ${email}`);
      const { runQuery, runExecute } = require('./db');
      const { v4: uuidv4 } = require('uuid');
      const existing = await runQuery('SELECT TOP 1 id FROM users WHERE email = ?', [email]);
      if (existing.length === 0) {
        await runExecute(
          `INSERT INTO users (id, name, email, password, role, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'admin', 'active', (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))`,
          [uuidv4(), name, email, password]
        );
        console.log('[Auto-Seed] Admin created');
      } else {
        await runExecute(
          `UPDATE users SET name = ?, password = ?, role = 'admin', status = 'active', updated_at = (SELECT CURRENT_TIMESTAMP)
           WHERE email = ?`,
          [name, password, email]
        );
        console.log('[Auto-Seed] Admin updated');
      }
    }
  } catch (e) {
    console.error('[Auto-Seed] Failed:', e.message);
  }
})();
