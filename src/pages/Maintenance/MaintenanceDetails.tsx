import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ChevronLeft, Calendar, Wrench, Car, AlertTriangle, Settings, Clock, Check, FileText, Printer } from 'lucide-react';
import { maintenanceAPI } from '../../services/api';

const MaintenanceDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [record, setRecord] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecord = async () => {
      if (!id) return;
      try {
        const data = await maintenanceAPI.getById(id);
        setRecord(data);
      } catch (error) {
        console.error('Error fetching maintenance record:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [id]);

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'غير محدد';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };

  const renderMaintenanceIcon = (type: string) => {
    switch (type) {
      case 'routine':
        return <Settings className="h-10 w-10 text-gray-500 dark:text-gray-300" />;
      case 'repair':
        return <Wrench className="h-10 w-10 text-gray-500 dark:text-gray-300" />;
      case 'emergency':
        return <AlertTriangle className="h-10 w-10 text-gray-500 dark:text-gray-300" />;
      default:
        return <Wrench className="h-10 w-10 text-gray-500 dark:text-gray-300" />;
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <Check className="w-3 h-3 ml-1" />
            مكتملة
          </span>
        );
      case 'scheduled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <Calendar className="w-3 h-3 ml-1" />
            مجدولة
          </span>
        );
      case 'in-progress':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <Clock className="w-3 h-3 ml-1" />
            قيد التنفيذ
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            {status}
          </span>
        );
    }
  };

  const renderMaintenanceType = (type: string) => {
    switch (type) {
      case 'routine':
        return 'صيانة دورية';
      case 'repair':
        return 'إصلاح';
      case 'emergency':
        return 'طارئة';
      default:
        return type;
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('الرجاء السماح بالنوافذ المنبثقة لطباعة التقرير');
      return;
    }

    printWindow.document.write(`
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8">
          <title>تقرير صيانة - ${record.description}</title>
          <style>
            body {
              font-family: 'Cairo', sans-serif;
              color: #333;
              margin: 40px;
              line-height: 1.6;
              background-color: #fff;
            }
            .header-container {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 3px double #ddd;
              padding-bottom: 20px;
              margin-bottom: 30px;
            }
            .header-title {
              font-size: 24px;
              font-weight: bold;
              color: #111;
            }
            .header-logo {
              height: 70px;
              width: 70px;
            }
            .section {
              margin-bottom: 25px;
            }
            .section-title {
              font-size: 18px;
              font-weight: bold;
              border-bottom: 1px solid #ddd;
              padding-bottom: 5px;
              margin-bottom: 15px;
              color: #444;
            }
            .grid-container {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
            }
            .data-item {
              display: flex;
              border-bottom: 1px dashed #eee;
              padding-bottom: 8px;
            }
            .data-label {
              font-weight: bold;
              width: 150px;
              color: #555;
            }
            .data-value {
              flex: 1;
              color: #000;
            }
            .badge {
              display: inline-block;
              padding: 3px 10px;
              border-radius: 4px;
              font-size: 12px;
              font-weight: bold;
              background-color: #eee;
            }
            .notes-box {
              border: 1px solid #ddd;
              border-radius: 4px;
              padding: 15px;
              background-color: #fafafa;
              min-height: 100px;
              white-space: pre-line;
            }
            .footer {
              margin-top: 50px;
              border-top: 1px solid #ddd;
              padding-top: 15px;
              text-align: center;
              font-size: 12px;
              color: #777;
            }
            @media print {
              @page {
                margin: 0;
              }
              body {
                margin: 1.6cm;
              }
              .no-print {
                display: none;
              }
            }
          </style>
          <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
        </head>
        <body>
          <div class="header-container">
            <div>
              <div class="header-title">إدارة المركبات</div>
              <div style="font-size: 14px; color: #666; margin-top: 5px;">تقرير صيانة مركبة رسمي</div>
            </div>
            <img src="/hy2a.png" class="header-logo" alt="logo" onerror="this.style.display='none'">
          </div>

          <div class="section">
            <div class="section-title">بيانات سجل الصيانة</div>
            <div class="grid-container">
              <div class="data-item">
                <div class="data-label">وصف الخدمة:</div>
                <div class="data-value" style="font-weight: 600;">${record.description}</div>
              </div>
              <div class="data-item">
                <div class="data-label">المركبة (رقم اللوحة):</div>
                <div class="data-value">${record.vehicle_plate || 'غير معروف'}</div>
              </div>
              <div class="data-item">
                <div class="data-label">نوع الصيانة:</div>
                <div class="data-value">${renderMaintenanceType(record.maintenance_type)}</div>
              </div>
              <div class="data-item">
                <div class="data-label">حالة الصيانة:</div>
                <div class="data-value"><span class="badge">${record.status === 'completed' ? 'مكتملة' : record.status === 'scheduled' ? 'مجدولة' : 'قيد التنفيذ'}</span></div>
              </div>
              <div class="data-item">
                <div class="data-label">تاريخ الخدمة:</div>
                <div class="data-value">${formatDate(record.service_date)}</div>
              </div>
              <div class="data-item">
                <div class="data-label">مركز الخدمة:</div>
                <div class="data-value">${record.service_center_type || 'غير حدد'}</div>
              </div>
              <div class="data-item">
                <div class="data-label">عداد المسافة:</div>
                <div class="data-value">${record.mileage ? `${record.mileage.toLocaleString()} كم` : 'غير محدد'}</div>
              </div>
              <div class="data-item">
                <div class="data-label">تاريخ الصيانة السابقة:</div>
                <div class="data-value">${formatDate(record.previous_service_due)}</div>
              </div>
            </div>
          </div>

          <div class="section">
            <div class="section-title">ملاحظات وتفاصيل إضافية</div>
            <div class="notes-box">${record.notes || 'لا توجد ملاحظات إضافية مسجلة.'}</div>
          </div>

          <div class="footer">
            تم استخراج هذا التقرير تلقائياً من نظام إدارة المركبات بتاريخ ${new Date().toLocaleDateString('ar-EG')}
          </div>

          <script>
            window.onload = function() {
              window.print();
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
  };

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="p-6">
        <Link to="/الصيانة" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 flex items-center mb-6">
          <ChevronLeft className="w-5 h-5 ml-1" />
          العودة إلى الصيانة
        </Link>
        <div className="card-bg rounded-lg shadow p-6 text-center">
          <AlertTriangle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h2 className="text-xl font-medium text-gray-900 dark:text-white mb-2">لم يتم العثور على سجل الصيانة</h2>
          <p className="text-gray-600 dark:text-gray-400">عذراً، لم نتمكن من العثور على سجل الصيانة المطلوب.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <Link to="/الصيانة" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 flex items-center">
        <ChevronLeft className="w-5 h-5 ml-1" />
        العودة إلى الصيانة
      </Link>

      <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start">
            <div className="flex-shrink-0 h-16 w-16 bg-gray-200 dark:bg-[#1a1a1a] rounded-md flex items-center justify-center ml-4">
              {renderMaintenanceIcon(record.maintenance_type)}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{record.description}</h1>
              <div className="flex items-center mt-2 space-x-2 rtl:space-x-reverse">
                {renderStatusBadge(record.status)}
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
                  {renderMaintenanceType(record.maintenance_type)}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
                  <Calendar className="w-3 h-3 ml-1" />
                  {formatDate(record.service_date)}
                </span>
              </div>
            </div>
          </div>
          <div className="flex-shrink-0">
            <button
              onClick={handlePrint}
              className="btn inline-flex items-center bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525] px-4 py-2"
            >
              <Printer className="w-4 h-4 ml-2 text-white" />
              طباعة
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6">
          <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">معلومات الخدمة</h2>
          <div className="space-y-4">
            <div>
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400">نوع الصيانة</div>
              <div className="mt-1 text-sm text-gray-900 dark:text-white">{renderMaintenanceType(record.maintenance_type)}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400">تاريخ الخدمة</div>
              <div className="mt-1 text-sm text-gray-900 dark:text-white">{formatDate(record.service_date)}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400">مركز الخدمة</div>
              <div className="mt-1 text-sm text-gray-900 dark:text-white">{record.service_center_type || 'غير محدد'}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-gray-500 dark:text-gray-400">موعد الصيانة السابقة</div>
              <div className="mt-1 text-sm text-gray-900 dark:text-white">{formatDate(record.previous_service_due)}</div>
            </div>
          </div>
        </div>

        <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6">
          <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">المركبة</h2>
          <div className="flex items-center">
            <div className="flex-shrink-0 h-12 w-12 bg-gray-200 dark:bg-[#1a1a1a] rounded-md flex items-center justify-center">
              <Car className="h-6 w-6 text-gray-500 dark:text-gray-300" />
            </div>
            <div className="mr-4">
              <div className="text-sm font-medium text-gray-900 dark:text-white">{record.vehicle_plate || 'غير معروف'}</div>
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {record.mileage ? `${record.mileage.toLocaleString()} كم` : 'عداد المسافة غير محدد'}
              </div>
            </div>
          </div>
        </div>

        <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6">
          <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">المستندات</h2>
          <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
            <FileText className="h-5 w-5 ml-2" />
            لا توجد مستندات مرتبطة بهذا السجل.
          </div>
        </div>
      </div>

      <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6">
        <h2 className="text-lg font-medium text-gray-900 dark:text-white mb-4">ملاحظات</h2>
        {record.notes ? (
          <div className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-line">{record.notes}</div>
        ) : (
          <div className="text-sm text-gray-500 dark:text-gray-400">لا توجد ملاحظات مسجلة.</div>
        )}
      </div>
    </div>
  );
};

export default MaintenanceDetails;
