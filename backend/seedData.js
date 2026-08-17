const { runExecute } = require('./db');
require('dotenv').config();
const insertPrefix = 'INSERT INTO';
const { v4: uuidv4 } = require('uuid');

async function seedDatabase() {
  try {
    console.log('Seeding database with initial data...');

    // Clean existing data to avoid duplicates
    const tablesOrder = [
      'trips',
      'fuel_records',
      'maintenance_records',
      'documents',
      'vehicles',
      'drivers',
      'service_centers',
      'departments',
    ];
    for (const t of tablesOrder) {
      try {
        await runExecute(`DELETE FROM ${t}`);
      } catch (e) {
        // ignore
      }
    }

    // Seed Departments
  const departments = [
    {
        id: uuidv4(),
      name: 'الإدارة التنفيذية',
        description: 'قسم الإدارة التنفيذية والمدراء',
        manager: 'خالد المزروعي',
        budget: 250000
    },
    {
        id: uuidv4(),
      name: 'الموارد البشرية',
        description: 'قسم الموارد البشرية والتوظيف',
        manager: 'فاطمة الشامسي',
        budget: 180000
    },
    {
        id: uuidv4(),
      name: 'النقل الجماعي',
        description: 'قسم خدمات النقل الجماعي والحافلات',
        manager: 'محمد الهاشمي',
        budget: 220000
    }
  ];
  
  for (const dept of departments) {
      await runExecute(
        `${insertPrefix} departments (id, name, description, manager, budget) VALUES (?, ?, ?, ?, ?)`,
        [dept.id, dept.name, dept.description, dept.manager, dept.budget]
      );
    }
    console.log('Departments seeded');

    // Seed Drivers
  const drivers = [
    {
        id: uuidv4(),
      name: 'محمد عبدالله',
      license_number: 'DL-12345',
      license_expiry: '2025-06-10',
        contact_number: '+971501234567',
      email: 'mohammed@example.com',
        status: 'active',
        department_id: departments[0].id,
        hire_date: '2020-03-15',
        emergency_contact_name: 'علي عبدالله',
        emergency_contact_phone: '+971508765432',
        emergency_contact_relationship: 'أخ',
        rating: 4.8,
        violations: 0
      },
      {
        id: uuidv4(),
      name: 'أحمد خالد',
      license_number: 'DL-23456',
      license_expiry: '2025-08-15',
        contact_number: '+971502345678',
      email: 'ahmed.k@example.com',
        status: 'active',
        department_id: departments[2].id,
        hire_date: '2019-08-10',
        emergency_contact_name: 'خالد أحمد',
        emergency_contact_phone: '+971509876543',
        emergency_contact_relationship: 'أب',
        rating: 4.5,
        violations: 1
      },
      {
        id: uuidv4(),
        name: 'سارة محمد',
      license_number: 'DL-34567',
      license_expiry: '2024-11-20',
        contact_number: '+971503456789',
        email: 'sara@example.com',
        status: 'active',
        department_id: departments[1].id,
        hire_date: '2021-05-20',
        emergency_contact_name: 'فاطمة محمد',
        emergency_contact_phone: '+971504567890',
        emergency_contact_relationship: 'أخت',
        rating: 4.9,
        violations: 0
      }
    ];

  for (const driver of drivers) {
      await runExecute(
        `${insertPrefix} drivers (id, name, license_number, license_expiry, contact_number, 
         email, status, department_id, hire_date, emergency_contact_name, 
         emergency_contact_phone, emergency_contact_relationship, rating, violations) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [driver.id, driver.name, driver.license_number, driver.license_expiry, 
         driver.contact_number, driver.email, driver.status, driver.department_id, 
         driver.hire_date, driver.emergency_contact_name, driver.emergency_contact_phone, 
         driver.emergency_contact_relationship, driver.rating, driver.violations]
      );
    }
    console.log('Drivers seeded');

    // Seed Vehicles
  const vehicles = [
    {
        id: uuidv4(),
      plate_number: 'AB-1234',
      type: 'sedan',
      model: 'Toyota Camry',
      year: 2022,
        color: 'أبيض',
      vin: 'JT2BF12K1W0123456',
      status: 'active',
      fuel_type: 'gasoline',
      current_mileage: 15420,
        assigned_driver_id: drivers[0].id,
      last_service_date: '2023-08-15',
      next_service_due: '2023-11-15',
      registration_expiry: '2024-05-10',
      insurance_expiry: '2024-02-28',
      last_location_lat: 24.4539,
      last_location_lng: 54.3773,
        department_id: departments[0].id
    },
    {
        id: uuidv4(),
      plate_number: 'CD-5678',
      type: 'SUV',
      model: 'Nissan Patrol',
      year: 2021,
        color: 'أسود',
      vin: '5N1AT2M1XFC123456',
      status: 'maintenance',
      fuel_type: 'gasoline',
      current_mileage: 32150,
      assigned_driver_id: null,
      last_service_date: '2023-09-20',
      next_service_due: '2023-12-20',
      registration_expiry: '2024-04-15',
      insurance_expiry: '2024-03-10',
      last_location_lat: 24.4225,
      last_location_lng: 54.4418,
        department_id: departments[1].id
    },
    {
        id: uuidv4(),
      plate_number: 'EF-9012',
      type: 'bus',
      model: 'Toyota Coaster',
      year: 2020,
        color: 'أبيض',
      vin: 'JTGFB518X01234567',
      status: 'active',
      fuel_type: 'diesel',
      current_mileage: 45780,
        assigned_driver_id: drivers[1].id,
      last_service_date: '2023-07-05',
      next_service_due: '2023-10-05',
      registration_expiry: '2024-06-22',
      insurance_expiry: '2024-05-15',
      last_location_lat: 24.4625,
      last_location_lng: 54.3612,
        department_id: departments[2].id
    }
  ];
  
  for (const vehicle of vehicles) {
      await runExecute(
        `${insertPrefix} vehicles (id, plate_number, type, model, year, color, vin, status, 
         fuel_type, current_mileage, assigned_driver_id, last_service_date, next_service_due, 
         registration_expiry, insurance_expiry, last_location_lat, last_location_lng, department_id) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [vehicle.id, vehicle.plate_number, vehicle.type, vehicle.model, vehicle.year, 
         vehicle.color, vehicle.vin, vehicle.status, vehicle.fuel_type, vehicle.current_mileage, 
         vehicle.assigned_driver_id, vehicle.last_service_date, vehicle.next_service_due, 
         vehicle.registration_expiry, vehicle.insurance_expiry, vehicle.last_location_lat, 
         vehicle.last_location_lng, vehicle.department_id]
      );
    }
    console.log('Vehicles seeded');

    // Update drivers with assigned vehicles
    await runExecute(
      'UPDATE drivers SET assigned_vehicle_id = ? WHERE id = ?',
      [vehicles[0].id, drivers[0].id]
    );
    await runExecute(
      'UPDATE drivers SET assigned_vehicle_id = ? WHERE id = ?',
      [vehicles[2].id, drivers[1].id]
    );

    // Seed Trips
  const trips = [
    {
        id: uuidv4(),
        vehicle_id: vehicles[0].id,
        driver_id: drivers[0].id,
        start_time: '2023-09-15T08:00:00',
        end_time: '2023-09-15T10:30:00',
        start_location: 'المقر الحكومي',
        end_location: 'مطار أبو ظبي',
      status: 'completed',
      distance: 35.2,
        purpose: 'نقل رسمي',
      fuel_consumed: 2.8,
        notes: 'نقل VIP للمطار',
        department_id: departments[0].id,
      passengers: 2
    },
    {
        id: uuidv4(),
        vehicle_id: vehicles[2].id,
        driver_id: drivers[1].id,
        start_time: '2023-09-16T09:00:00',
        end_time: '2023-09-16T15:00:00',
        start_location: 'الحرم الحكومي',
        end_location: 'الحرم الحكومي',
      status: 'completed',
      distance: 120.5,
        purpose: 'نقل الموظفين',
      fuel_consumed: 12.5,
        notes: 'خدمة نقل الموظفين صباحاً ومساءً',
        department_id: departments[2].id,
      passengers: 15
    }
  ];
  
  for (const trip of trips) {
      await runExecute(
        `INSERT INTO trips (id, vehicle_id, driver_id, start_time, end_time, start_location, 
         end_location, status, distance, purpose, fuel_consumed, notes, department_id, passengers) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [trip.id, trip.vehicle_id, trip.driver_id, trip.start_time, trip.end_time, 
         trip.start_location, trip.end_location, trip.status, trip.distance, trip.purpose, 
         trip.fuel_consumed, trip.notes, trip.department_id, trip.passengers]
      );
    }
    console.log('Trips seeded');

    // Seed Fuel Records
  const fuelRecords = [
    {
        id: uuidv4(),
        vehicle_id: vehicles[0].id,
        driver_id: drivers[0].id,
      date: '2023-09-10',
      fuel_amount: 45.5,
      fuel_type: 'gasoline',
      cost: 175.2,
      odometer: 15200,
      remaining_liters: 12.5,
      remaining_egp: 48.25
    },
    {
        id: uuidv4(),
        vehicle_id: vehicles[2].id,
        driver_id: drivers[1].id,
      date: '2023-09-12',
      fuel_amount: 60.0,
      fuel_type: 'diesel',
      cost: 198.0,
      odometer: 45600,
      remaining_liters: 18.0,
      remaining_egp: 59.40
      }
    ];

    for (const fuel of fuelRecords) {
      await runExecute(
        `${insertPrefix} fuel_records (id, vehicle_id, driver_id, date, fuel_amount, fuel_type, 
         cost, odometer, remaining_liters, remaining_egp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [fuel.id, fuel.vehicle_id, fuel.driver_id, fuel.date, fuel.fuel_amount, 
         fuel.fuel_type, fuel.cost, fuel.odometer, fuel.remaining_liters, fuel.remaining_egp]
      );
    }
    console.log('Fuel records seeded');

    // Seed Maintenance Records
  const maintenanceRecords = [
    {
        id: uuidv4(),
        vehicle_id: vehicles[0].id,
        maintenance_type: 'routine',
      service_date: '2023-08-15',
        description: 'تغيير الزيت واستبدال الفلاتر وفحص عام',
        service_center_type: 'توكيل',
      status: 'completed',
        previous_service_due: '2023-11-15',
        notes: 'المركبة في حالة جيدة، التغيير التالي عند 20,000 كم',
        mileage: 15000
      },
      {
        id: uuidv4(),
        vehicle_id: vehicles[1].id,
        maintenance_type: 'repair',
      service_date: '2023-09-20',
        description: 'إصلاح نظام الفرامل، استبدال وسادات الفرامل الأمامية',
        service_center_type: 'مركز خارجي',
        status: 'completed',
        previous_service_due: '2023-12-20',
        notes: 'تم تغيير سائل الفرامل أيضاً، المركبة الآن في حالة جيدة',
        mileage: 32000
      }
    ];

    for (const maintenance of maintenanceRecords) {
      await runExecute(
        `${insertPrefix} maintenance_records (id, vehicle_id, maintenance_type, service_date, 
         description, service_center_type, status, previous_service_due, notes, mileage) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [maintenance.id, maintenance.vehicle_id, maintenance.maintenance_type, 
         maintenance.service_date, maintenance.description, maintenance.service_center_type, 
         maintenance.status, maintenance.previous_service_due, maintenance.notes, maintenance.mileage]
      );
    }
    console.log('Maintenance records seeded');

    // Seed Documents
  const documents = [
    {
        id: uuidv4(),
      type: 'registration',
        vehicle_id: vehicles[0].id,
      document_number: 'REG-12345',
      issue_date: '2023-05-10',
      expiry_date: '2024-05-10',
        issuing_authority: 'إدارة النقل أبو ظبي',
      status: 'active',
        notes: 'تسجيل المركبة السنوي'
    },
    {
        id: uuidv4(),
      type: 'insurance',
        vehicle_id: vehicles[0].id,
      document_number: 'INS-67890',
      issue_date: '2023-02-28',
      expiry_date: '2024-02-28',
        issuing_authority: 'شركة التأمين الوطنية',
      status: 'active',
        notes: 'بوليصة تأمين شاملة'
    },
    {
        id: uuidv4(),
      type: 'license',
        driver_id: drivers[0].id,
        document_number: 'DL-12345',
      issue_date: '2019-06-15',
      expiry_date: '2024-06-15',
        issuing_authority: 'هيئة رخص القيادة الإماراتية',
      status: 'active',
        notes: 'رخصة قيادة بجميع فئات المركبات'
    }
  ];
  
  for (const doc of documents) {
      await runExecute(
        `${insertPrefix} documents (id, type, vehicle_id, driver_id, document_number, 
         issue_date, expiry_date, issuing_authority, status, notes) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [doc.id, doc.type, doc.vehicle_id, doc.driver_id, doc.document_number, 
         doc.issue_date, doc.expiry_date, doc.issuing_authority, doc.status, doc.notes]
      );
    }
    console.log('Documents seeded');

    // Seed Service Centers
    const serviceCenters = [
      {
        id: uuidv4(),
        name: 'الكراج الحكومي المركزي',
        address: 'المنطقة الصناعية، أبو ظبي',
        phone: '+97124567890',
        email: 'maintenance@govgarage.ae',
        is_government_owned: 1
      },
      {
        id: uuidv4(),
        name: 'خدمات السيارات المتميزة',
        address: 'مصفح، أبو ظبي',
        phone: '+97126789012',
        email: 'service@premiumauto.ae',
        is_government_owned: 0
      }
    ];

    for (const center of serviceCenters) {
      await runExecute(
        `${insertPrefix} service_centers (id, name, address, phone, email, is_government_owned) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [center.id, center.name, center.address, center.phone, center.email, center.is_government_owned]
      );
    }
    console.log('Service centers seeded');

    console.log('Database seeding completed successfully');

  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('Database seeding completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Database seeding failed:', error);
      process.exit(1);
    });
}

module.exports = { seedDatabase }; 
