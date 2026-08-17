const { runExecute, runQuery } = require('./db');

async function addUsers() {
  try {
    console.log('إضافة مستخدمين جدد...');

    // التحقق من وجود المستخدمين أولاً
    const existingUsers = await runQuery('SELECT email FROM users');
    console.log(`عدد المستخدمين الحاليين: ${existingUsers.length}`);

    const users = [
      {
        id: '3',
        name: 'سارة أحمد',
        email: 'sara@example.com',
        password: 'sara123',
        role: 'manager',
        status: 'active'
      },
      {
        id: '4',
        name: 'محمد علي',
        email: 'mohamed@example.com',
        password: 'mohamed123',
        role: 'driver',
        status: 'active'
      },
      {
        id: '5',
        name: 'فاطمة حسن',
        email: 'fatima@example.com',
        password: 'fatima123',
        role: 'user',
        status: 'active'
      },
      {
        id: '6',
        name: 'علي محمود',
        email: 'ali@example.com',
        password: 'ali123',
        role: 'driver',
        status: 'active'
      },
      {
        id: '7',
        name: 'نور الدين',
        email: 'nour@example.com',
        password: 'nour123',
        role: 'manager',
        status: 'active'
      }
    ];

    let addedCount = 0;
    for (const user of users) {
      try {
        // التحقق من عدم وجود المستخدم
        const existingUser = await runQuery('SELECT id FROM users WHERE email = ?', [user.email]);
        
        if (existingUser.length === 0) {
          await runExecute(`
            INSERT INTO users (id, name, email, password, role, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, (SELECT CURRENT_TIMESTAMP), (SELECT CURRENT_TIMESTAMP))
          `, [user.id, user.name, user.email, user.password, user.role, user.status]);
          
          console.log(`✅ تم إضافة المستخدم: ${user.name} (${user.email})`);
          addedCount++;
        } else {
          console.log(`⚠️ المستخدم موجود بالفعل: ${user.name} (${user.email})`);
        }
      } catch (error) {
        console.error(`❌ خطأ في إضافة المستخدم ${user.name}:`, error.message);
      }
    }

    console.log(`\n🎉 تم إضافة ${addedCount} مستخدم جديد بنجاح!`);
    
    // عرض جميع المستخدمين
    const allUsers = await runQuery('SELECT name, email, role FROM users ORDER BY name');
    console.log('\n📋 قائمة جميع المستخدمين:');
    allUsers.forEach((user, index) => {
      console.log(`${index + 1}. ${user.name} - ${user.email} (${user.role})`);
    });

    console.log('\n🔑 بيانات تسجيل الدخول:');
    console.log('1. مدير النظام - admin@example.com / admin123');
    console.log('2. أحمد محمد - ahmed@example.com / user123');
    console.log('3. سارة أحمد - sara@example.com / sara123 (مدير)');
    console.log('4. محمد علي - mohamed@example.com / mohamed123 (سائق)');
    console.log('5. فاطمة حسن - fatima@example.com / fatima123 (مستخدم)');
    console.log('6. علي محمود - ali@example.com / ali123 (سائق)');
    console.log('7. نور الدين - nour@example.com / nour123 (مدير)');

  } catch (error) {
    console.error('❌ خطأ في إضافة المستخدمين:', error);
  }
}

// تشغيل السكريبت إذا تم استدعاؤه مباشرة
if (require.main === module) {
  addUsers();
}

module.exports = { addUsers };
