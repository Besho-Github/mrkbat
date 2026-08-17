import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Plus, 
  Search, 
  Filter, 
  ChevronDown, 
  Car, 
  MoreHorizontal, 
  Check, 
  Calendar, 
  Settings, 
  Clock, 
  Wrench, 
  AlertTriangle,
  Printer
} from 'lucide-react';
import { maintenanceAPI, vehicleAPI } from '../../services/api';

interface GroupedMaintenance {
  [date: string]: any[];
}

const MaintenanceList: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [filterVehicle, setFilterVehicle] = useState<string | null>(null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showVehicleDropdown, setShowVehicleDropdown] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('cards');
  const [showAddModal, setShowAddModal] = useState(false);
  const [maintenanceRecords, setMaintenanceRecords] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    vehicleId: '',
    maintenanceType: 'routine',
    serviceDate: new Date().toISOString().split('T')[0],
    description: '',
    serviceCenterType: '',
    status: 'scheduled',
    previousServiceDue: '',
    notes: '',
    mileage: ''
  });
  const [editingRecord, setEditingRecord] = useState<any | null>(null);

  useEffect(() => {
    // Add style tag to fix calendar picker icon color
    const style = document.createElement('style');
    style.innerHTML = `
      .date-input::-webkit-calendar-picker-indicator,
      .time-input::-webkit-calendar-picker-indicator {
        filter: invert(1) brightness(100%);
      }
      
      input[type="date"]::-webkit-calendar-picker-indicator {
        filter: invert(1) brightness(100%);
        opacity: 1;
      }
    `;
    document.head.appendChild(style);

    // Cleanup function to remove the style tag when component unmounts
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Fetch data on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [maintenanceData, vehiclesData] = await Promise.all([
          maintenanceAPI.getAll(),
          vehicleAPI.getAll()
        ]);
        setMaintenanceRecords(maintenanceData);
        setVehicles(vehiclesData);
      } catch (error) {
        console.error('Error fetching maintenance data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Handle form input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Handle form submission (create or update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const newMaintenanceRecord = {
        vehicle_id: formData.vehicleId,
        maintenance_type: formData.maintenanceType,
        service_date: formData.serviceDate,
        description: formData.description,
        service_center_type: formData.serviceCenterType,
        status: formData.status,
        previous_service_due: formData.previousServiceDue || null,
        notes: formData.notes || null,
        mileage: formData.mileage ? parseInt(formData.mileage) : null
      };
      
      if (editingRecord) {
        await maintenanceAPI.update(editingRecord.id, newMaintenanceRecord);
      } else {
        await maintenanceAPI.create(newMaintenanceRecord);
      }
      
      // Refresh maintenance records
      const updatedRecords = await maintenanceAPI.getAll();
      setMaintenanceRecords(updatedRecords);
      
      // Close the modal and reset form
      setShowAddModal(false);
      setEditingRecord(null);
      setFormData({
        vehicleId: '',
        maintenanceType: 'routine',
        serviceDate: new Date().toISOString().split('T')[0],
        description: '',
        serviceCenterType: '',
        status: 'scheduled',
        previousServiceDue: '',
        notes: '',
        mileage: ''
      });
      
      alert(editingRecord ? 'تم تعديل سجل الصيانة بنجاح' : 'تم إضافة سجل الصيانة بنجاح');
    } catch (error) {
      console.error('Error saving maintenance record:', error);
      alert('حدث خطأ في حفظ سجل الصيانة');
    }
  };

  const openEditModal = (record: any) => {
    setEditingRecord(record);
    setFormData({
      vehicleId: record.vehicle_id,
      maintenanceType: record.maintenance_type,
      serviceDate: record.service_date ? record.service_date.split('T')[0] : new Date().toISOString().split('T')[0],
      description: record.description || '',
      serviceCenterType: record.service_center_type || '',
      status: record.status || 'scheduled',
      previousServiceDue: record.previous_service_due ? record.previous_service_due.split('T')[0] : '',
      notes: record.notes || '',
      mileage: record.mileage != null ? String(record.mileage) : '',
    });
    setShowAddModal(true);
  };

  const handleDelete = async (record: any) => {
    const confirmDelete = window.confirm('هل تريد حذف سجل الصيانة؟');
    if (!confirmDelete) return;
    try {
      await maintenanceAPI.delete(record.id);
      const updated = await maintenanceAPI.getAll();
      setMaintenanceRecords(updated);
      alert('تم حذف سجل الصيانة بنجاح');
    } catch (e) {
      alert('حدث خطأ أثناء حذف سجل الصيانة');
    }
  };

  // Filter the maintenance records based on search term and filters
  const filteredRecords = maintenanceRecords.filter(record => {
    const vehicle = vehicles.find(v => v.id === record.vehicle_id);

    const matchesSearch =
      (vehicle ? vehicle.plate_number.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (vehicle ? vehicle.model.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (record.description ? record.description.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (record.maintenance_type ? record.maintenance_type.toLowerCase().includes(searchTerm.toLowerCase()) : false);

    const matchesStatus = filterStatus ? record.status === filterStatus : true;
    const matchesType = filterType ? record.maintenance_type === filterType : true;
    const matchesVehicle = filterVehicle ? record.vehicle_id === filterVehicle : true;

    return matchesSearch && matchesStatus && matchesType && matchesVehicle;
  });

  // Group records by date for card view
  const groupedRecords = useMemo(() => {
    const grouped: GroupedMaintenance = {};
    
    filteredRecords.forEach(record => {
      // Use service_date or fall back to current date for scheduled maintenance
      const date = record.service_date
        ? record.service_date
        : new Date().toISOString().split('T')[0];
        
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(record);
    });
    
    // Sort each day's records
    Object.keys(grouped).forEach(date => {
      grouped[date].sort((a, b) => {
        // Sort by status first (scheduled first, then others)
        if (a.status === 'scheduled' && b.status !== 'scheduled') return -1;
        if (a.status !== 'scheduled' && b.status === 'scheduled') return 1;
        
        return new Date(b.service_date || 0).getTime() - new Date(a.service_date || 0).getTime();
      });
    });
    
    return grouped;
  }, [filteredRecords]);

  // Sort dates for the cards
  const sortedDates = useMemo(() => {
    return Object.keys(groupedRecords).sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
  }, [groupedRecords]);

  const handlePrintList = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('الرجاء السماح بالنوافذ المنبثقة لطباعة جدول الصيانة');
      return;
    }

    const rowsHtml = filteredRecords.map(record => {
      const typeText = record.maintenance_type === 'routine' ? 'صيانة دورية' : record.maintenance_type === 'repair' ? 'إصلاح' : record.maintenance_type === 'emergency' ? 'طارئة' : record.maintenance_type;
      const statusText = record.status === 'completed' ? 'مكتملة' : record.status === 'scheduled' ? 'مجدولة' : 'قيد التنفيذ';
      const vehicleInfo = getVehicleInfo(record.vehicle_id);
      return `
        <tr>
          <td>${vehicleInfo}</td>
          <td style="font-weight: 600;">${record.description}</td>
          <td>${typeText}</td>
          <td>${record.service_center_type || 'غير محدد'}</td>
          <td>${formatDate(record.service_date)}</td>
          <td>${record.mileage ? record.mileage.toLocaleString() : 'غير محدد'}</td>
          <td>${statusText}</td>
          <td>${record.notes || ''}</td>
        </tr>
      `;
    }).join('');

    printWindow.document.write(`
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8">
          <title>بيان سجلات الصيانة</title>
          <style>
            body {
              font-family: 'Cairo', sans-serif;
              color: #333;
              margin: 30px;
              line-height: 1.6;
              background-color: #fff;
            }
            .header-container {
              display: flex;
              justify-content: space-between;
              align-items: center;
              border-bottom: 3px double #ddd;
              padding-bottom: 15px;
              margin-bottom: 20px;
            }
            .header-title {
              font-size: 22px;
              font-weight: bold;
              color: #111;
            }
            .header-logo {
              height: 60px;
              width: 60px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 15px;
              font-size: 13px;
            }
            th, td {
              border: 1px solid #ccc;
              padding: 10px 8px;
              text-align: right;
            }
            th {
              background-color: #f5f5f5;
              font-weight: bold;
              color: #444;
            }
            tr:nth-child(even) {
              background-color: #fafafa;
            }
            .footer {
              margin-top: 30px;
              border-top: 1px solid #ddd;
              padding-top: 10px;
              text-align: center;
              font-size: 11px;
              color: #777;
            }
            @media print {
              @page {
                margin: 0;
              }
              body {
                margin: 1.6cm;
              }
              tr {
                page-break-inside: avoid;
              }
            }
          </style>
          <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
        </head>
        <body>
          <div class="header-container">
            <div>
              <div class="header-title">إدارة المركبات</div>
              <div style="font-size: 13px; color: #666; margin-top: 5px;">بيان وسجلات صيانة المركبات</div>
            </div>
            <img src="/hy2a.png" class="header-logo" alt="logo" onerror="this.style.display='none'">
          </div>

          <table>
            <thead>
              <tr>
                <th>المركبة</th>
                <th>وصف الصيانة</th>
                <th>نوع الصيانة</th>
                <th>مركز الخدمة</th>
                <th>التاريخ</th>
                <th>قراءة العداد (كم)</th>
                <th>الحالة</th>
                <th>ملاحظات</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml || '<tr><td colspan="8" style="text-align: center;">لا توجد سجلات صيانة متوفرة للطباعة</td></tr>'}
            </tbody>
          </table>

          <div class="footer">
            تم استخراج هذا البيان تلقائياً من نظام إدارة المركبات بتاريخ ${new Date().toLocaleDateString('ar-EG')}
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

  const handlePrintSingle = (record: any) => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('الرجاء السماح بالنوافذ المنبثقة لطباعة التقرير');
      return;
    }

    const typeText = record.maintenance_type === 'routine' ? 'صيانة دورية' : record.maintenance_type === 'repair' ? 'إصلاح' : record.maintenance_type === 'emergency' ? 'طارئة' : record.maintenance_type;
    const statusText = record.status === 'completed' ? 'مكتملة' : record.status === 'scheduled' ? 'مجدولة' : 'قيد التنفيذ';
    const vehicleInfo = getVehicleInfo(record.vehicle_id);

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
                <div class="data-value">${vehicleInfo}</div>
              </div>
              <div class="data-item">
                <div class="data-label">نوع الصيانة:</div>
                <div class="data-value">${typeText}</div>
              </div>
              <div class="data-item">
                <div class="data-label">حالة الصيانة:</div>
                <div class="data-value"><span class="badge">${statusText}</span></div>
              </div>
              <div class="data-item">
                <div class="data-label">تاريخ الخدمة:</div>
                <div class="data-value">${formatDate(record.service_date)}</div>
              </div>
              <div class="data-item">
                <div class="data-label">مركز الخدمة:</div>
                <div class="data-value">${record.service_center_type || 'غير محدد'}</div>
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

  // Get vehicle plate number and model
  const getVehicleInfo = (vehicleId: string) => {
    const vehicle = vehicles.find(vehicle => vehicle.id === vehicleId);
    return vehicle 
      ? `${vehicle.plate_number} - ${vehicle.model} (${vehicle.year})`
      : 'غير معروف';
  };

  // Get service center type
  const getServiceCenterType = (serviceCenterType: string | null) => {
    return serviceCenterType || 'غير محدد';
  };

  // Format date to a more readable format
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'غير محدد';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };

  // Render status badge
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

  // Render maintenance type badge
  const renderMaintenanceTypeBadge = (type: string) => {
    switch (type) {
      case 'routine':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <Settings className="w-3 h-3 ml-1" />
            صيانة دورية
          </span>
        );
      case 'repair':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <Wrench className="w-3 h-3 ml-1" />
            إصلاح
          </span>
        );
      case 'emergency':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            <AlertTriangle className="w-3 h-3 ml-1" />
            طارئة
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-gray-300">
            {type}
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">الصيانة</h1>
        <div className="flex space-x-2 rtl:space-x-reverse">
          <button 
            className={`px-3 py-1 rounded-md ${viewMode === 'cards' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-200 text-gray-700 dark:bg-[#101010] dark:text-gray-300'}`}
            onClick={() => setViewMode('cards')}
          >
            بطاقات
          </button>
          <button 
            className={`px-3 py-1 rounded-md ${viewMode === 'list' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-200 text-gray-700 dark:bg-[#101010] dark:text-gray-300'}`}
            onClick={() => setViewMode('list')}
          >
            قائمة
          </button>
          <button 
            className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525] inline-flex items-center mr-2"
            onClick={handlePrintList}
          >
            <Printer className="w-4 h-4 ml-2 text-white" />
            طباعة
          </button>
          <button 
            className="btn btn-primary inline-flex items-center mr-2"
            onClick={() => setShowAddModal(true)}
          >
            <Plus className="w-4 h-4 ml-2 dark:text-white" />
            إضافة سجل صيانة
          </button>
        </div>
      </div>

      {/* Add Maintenance Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowAddModal(false)}
          >
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 dark:bg-[#040404] opacity-75"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            
            <div 
              className="inline-block align-bottom card-bg rounded-lg text-right overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-2xl sm:w-full p-6 dark:bg-[#101010]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                  إضافة سجل صيانة جديد
                </h3>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Vehicle Selection */}
                  <div>
                    <label htmlFor="vehicleId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      المركبة *
                    </label>
                    <select
                      id="vehicleId"
                      name="vehicleId"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.vehicleId}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="" disabled>اختر المركبة</option>
                      {vehicles.map(vehicle => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.plate_number} - {vehicle.model} ({vehicle.year})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Maintenance Type */}
                  <div>
                    <label htmlFor="maintenanceType" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      نوع الصيانة *
                    </label>
                    <select
                      id="maintenanceType"
                      name="maintenanceType"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.maintenanceType}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="routine">صيانة دورية</option>
                      <option value="repair">إصلاح</option>
                      <option value="emergency">طارئة</option>
                    </select>
                  </div>

                  {/* Service Date */}
                  <div>
                    <label htmlFor="serviceDate" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ الصيانة *
                    </label>
                    <input
                      type="date"
                      id="serviceDate"
                      name="serviceDate"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white"
                      value={formData.serviceDate}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الحالة *
                    </label>
                    <select
                      id="status"
                      name="status"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.status}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="scheduled">مجدولة</option>
                      <option value="in-progress">قيد التنفيذ</option>
                      <option value="completed">مكتملة</option>
                    </select>
                  </div>

                  {/* Description */}
                  <div className="md:col-span-2">
                    <label htmlFor="description" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      وصف الصيانة *
                    </label>
                    <input
                      type="text"
                      id="description"
                      name="description"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.description}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Service Center */}
                  <div>
                    <label htmlFor="serviceCenterType" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      مركز الخدمة *
                    </label>
                    <select
                      id="serviceCenterType"
                      name="serviceCenterType"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.serviceCenterType}
                      onChange={handleInputChange}
                      required
                    >
                      <option value="" disabled>اختر مركز الخدمة</option>
                      <option value="داخل الهيئة">داخل الهيئة</option>
                      <option value="توكيل">توكيل</option>
                      <option value="مركز خارجي">مركز خارجي</option>
                    </select>
                  </div>

                  {/* Mileage */}
                  <div>
                    <label htmlFor="mileage" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      قراءة العداد السابق لأخر صيانة
                    </label>
                    <input
                      type="number"
                      id="mileage"
                      name="mileage"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.mileage}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Previous Service Due */}
                  <div>
                    <label htmlFor="previousServiceDue" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      موعد الصيانة السابقة
                    </label>
                    <input
                      type="date"
                      id="previousServiceDue"
                      name="previousServiceDue"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white"
                      value={formData.previousServiceDue}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Notes */}
                  <div className="md:col-span-2">
                    <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      ملاحظات إضافية
                    </label>
                    <textarea
                      id="notes"
                      name="notes"
                      rows={3}
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.notes}
                      onChange={handleInputChange}
                    ></textarea>
                  </div>
                </div>

                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]"
                    onClick={() => setShowAddModal(false)}
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="btn ml-2 mr-2 inline-flex items-center bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]"
                  >
                    حفظ سجل الصيانة
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="rounded-lg shadow-lg bg-transparent">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Search */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="input pl-10 dark:bg-[#1a1a1a] dark:border-transparent"
              placeholder="البحث في سجلات الصيانة..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowStatusDropdown(!showStatusDropdown);
                setShowTypeDropdown(false);
                setShowVehicleDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 ml-2" />
                <span>{filterStatus ? `الحالة: ${filterStatus === 'completed' ? 'مكتملة' : filterStatus === 'in-progress' ? 'قيد التنفيذ' : 'مجدولة'}` : 'تصفية حسب الحالة'}</span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400" />
            </button>
            {showStatusDropdown && (
              <div className="absolute z-10 mt-1 w-full card-bg shadow-lg rounded-md py-1">
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus(null);
                    setShowStatusDropdown(false);
                  }}
                >
                  جميع الحالات
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('completed');
                    setShowStatusDropdown(false);
                  }}
                >
                  مكتملة
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('in-progress');
                    setShowStatusDropdown(false);
                  }}
                >
                  قيد التنفيذ
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('scheduled');
                    setShowStatusDropdown(false);
                  }}
                >
                  مجدولة
                </button>
              </div>
            )}
          </div>

          {/* Maintenance Type Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowTypeDropdown(!showTypeDropdown);
                setShowStatusDropdown(false);
                setShowVehicleDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 ml-2" />
                <span>{filterType ? `النوع: ${filterType === 'routine' ? 'صيانة دورية' : filterType === 'repair' ? 'إصلاح' : 'طارئة'}` : 'تصفية حسب نوع الصيانة'}</span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400" />
            </button>
            {showTypeDropdown && (
              <div className="absolute z-10 mt-1 w-full card-bg shadow-lg rounded-md py-1">
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterType(null);
                    setShowTypeDropdown(false);
                  }}
                >
                  جميع الأنواع
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterType('routine');
                    setShowTypeDropdown(false);
                  }}
                >
                  صيانة دورية
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterType('repair');
                    setShowTypeDropdown(false);
                  }}
                >
                  إصلاح
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterType('emergency');
                    setShowTypeDropdown(false);
                  }}
                >
                  طارئة
                </button>
              </div>
            )}
          </div>

          {/* Vehicle Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowVehicleDropdown(!showVehicleDropdown);
                setShowStatusDropdown(false);
                setShowTypeDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Car className="h-5 w-5 text-gray-400 ml-2" />
                <span>
                  {filterVehicle 
                    ? `المركبة: ${vehicles.find(v => v.id === filterVehicle)?.plate_number || 'غير معروف'}` 
                    : 'تصفية حسب المركبة'}
                </span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400" />
            </button>
            {showVehicleDropdown && (
              <div className="absolute z-10 mt-1 w-full card-bg shadow-lg rounded-md py-1 max-h-60 overflow-y-auto">
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterVehicle(null);
                    setShowVehicleDropdown(false);
                  }}
                >
                  جميع المركبات
                </button>
                {vehicles.map((vehicle) => (
                  <button
                    key={vehicle.id}
                    className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                    onClick={() => {
                      setFilterVehicle(vehicle.id);
                      setShowVehicleDropdown(false);
                    }}
                  >
                    {vehicle.plate_number} - {vehicle.model}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'cards' ? (
        /* Cards View */
        <div className="space-y-4">
          {sortedDates.length > 0 ? (
            sortedDates.map(date => (
              <div key={date} className="card-bg rounded-lg shadow border-0 dark:border-0">
                <div className="bg-gray-50 dark:bg-[#1a1a1a] p-4 border-0 dark:border-0">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">{formatDate(date)}</h3>
                </div>
                <div className="divide-y-0 divide-transparent dark:divide-transparent">
                  {groupedRecords[date].map(record => (
                    <div key={record.id} className="p-4 hover:bg-[#f7ede0] transition-colors relative">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0 h-12 w-12 bg-[#f3eadf] rounded-md flex items-center justify-center mt-0.5">
                              {record.maintenance_type === 'routine' ? (
                                <Settings className="h-7 w-7 text-gray-500 dark:text-gray-300" />
                              ) : (
                                <Wrench className="h-7 w-7 text-gray-500 dark:text-gray-300" />
                              )}
                            </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#43382d] leading-6">
                                {record.description}
                              </span>
                              <div className="flex flex-wrap items-center gap-1">
                                {renderStatusBadge(record.status)}
                                {renderMaintenanceTypeBadge(record.maintenance_type)}
                              </div>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#7b6a56]">
                              <span>
                                <span className="font-medium">المركبة:</span> {getVehicleInfo(record.vehicle_id)}
                              </span>
                              <span>
                                <span className="font-medium">مركز الخدمة:</span> {getServiceCenterType(record.service_center_type)}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#7b6a56]">
                              <span>
                                <span className="font-medium">عداد المسافة:</span> {record.mileage ? `${record.mileage.toLocaleString()} كم` : 'غير محدد'}
                              </span>
                              {record.previous_service_due && (
                                <span>
                                  <span className="font-medium">موعد الصيانة السابقة:</span> {formatDate(record.previous_service_due)}
                                </span>
                              )}
                            </div>
                            {record.notes && (
                              <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                                <span className="font-medium">ملاحظات:</span> {record.notes}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="relative">
                          <button className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300" onClick={() => setMenuOpenId(menuOpenId === record.id ? null : record.id)}>
                            <MoreHorizontal className="h-5 w-5" />
                          </button>
                          {menuOpenId === record.id && (
                            <div className="absolute left-0 mt-2 w-36 card-bg rounded-md shadow-lg py-1 z-10">
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  openEditModal(record);
                                }}
                              >
                                تعديل
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  handlePrintSingle(record);
                                }}
                              >
                                طباعة
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  handleDelete(record);
                                }}
                              >
                                حذف
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-6 text-center">
              <Wrench className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على سجلات صيانة</h3>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                حاول تعديل معايير البحث أو التصفية.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* List View */
        <div className="card-bg rounded-lg shadow border-0 dark:border-0">
          <div className="table-container">
            <table className="table dark:border-0">
              <thead className="bg-[#f8efe2] border-0">
                <tr className="border-0 dark:border-0">
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    الوصف
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    المركبة
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    التاريخ
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    النوع
                  </th>
                   <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                    الحالة
                  </th>
                  <th scope="col" className="relative px-6 py-3">
                    <span className="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-0 divide-transparent dark:divide-transparent">
                {filteredRecords.length > 0 ? (
                  filteredRecords.map(record => (
                    <tr key={record.id} className="hover:bg-[#f7ede0] border-0">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-[#43382d]">
                          {record.description}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {getServiceCenterType(record.service_center_type)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-[#43382d]">
                          {getVehicleInfo(record.vehicle_id)}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {record.mileage ? `${record.mileage.toLocaleString()} كم` : 'غير محدد'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {formatDate(record.service_date)}
                        </div>
                        {record.previous_service_due && (
                          <div className="text-sm text-[#7b6a56]">
                            موعد الصيانة السابقة: {formatDate(record.previous_service_due)}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderMaintenanceTypeBadge(record.maintenance_type)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderStatusBadge(record.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="relative inline-block text-left">
                          <button className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300" onClick={() => setMenuOpenId(menuOpenId === record.id ? null : record.id)}>
                            <MoreHorizontal className="h-5 w-5" />
                          </button>
                          {menuOpenId === record.id && (
                            <div className="origin-top-left absolute left-0 mt-2 w-36 card-bg rounded-md shadow-lg py-1 z-10">
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  openEditModal(record);
                                }}
                              >
                                تعديل
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  handlePrintSingle(record);
                                }}
                              >
                                طباعة
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  handleDelete(record);
                                }}
                              >
                                حذف
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center">
                      <Wrench className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على سجلات صيانة</h3>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        حاول تعديل معايير البحث أو التصفية.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default MaintenanceList;
