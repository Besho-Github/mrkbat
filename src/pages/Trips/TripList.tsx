import React, { useState, useMemo, useEffect } from 'react';
import { Plus, Search, Filter, ChevronDown, Calendar, Car, MoreHorizontal, Clock, Check, X, Printer } from 'lucide-react';
import { tripAPI, driverAPI, vehicleAPI, branchAPI } from '../../services/api';

interface GroupedTrips {
  [date: string]: any[];
}

const TripList: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterDepartment, setFilterDepartment] = useState<string | null>(null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [showMovementOrderForm, setShowMovementOrderForm] = useState(false);
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');
  const [trips, setTrips] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openMenuTripId, setOpenMenuTripId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    purpose: '',
    vehicleId: '',
    driverId: '',
    startLocation: '',
    endLocation: '',
    date: '',
    time: '',
    departmentId: '',
    passengers: 1,
    notes: '',
    companions: '',
    startOdometer: ''
  });
  const [editingTrip, setEditingTrip] = useState<any | null>(null);

  // Fetch data on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tripsData, vehiclesData, driversData, departmentsDataRaw] = await Promise.all([
          tripAPI.getAll(),
          vehicleAPI.getAll(),
          driverAPI.getAll(),
          branchAPI.getAll()
        ]);
        setTrips(tripsData);
        setVehicles(vehiclesData);
        setDrivers(driversData);
        const departmentsData = (departmentsDataRaw || []).map((b: any) => ({ id: String(b.BranchID), name: b.BranchName }));
        setDepartments(departmentsData);
      } catch (error) {
        console.error('Error fetching trips data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Handle input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData({
      ...formData,
      [id]: value
    });
  };

  // Handle form submission (create or update)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Combine date and time into a single timestamp
      const startDateTime = new Date(`${formData.date}T${formData.time}`);
      
      const selectedDepartment = departments.find((d) => d.id === formData.departmentId);
      
      if (editingTrip) {
        const updateTrip = {
          vehicle_id: formData.vehicleId,
          driver_id: formData.driverId || null,
          start_time: startDateTime.toISOString(),
          end_time: editingTrip.end_time || null,
          start_location: formData.startLocation,
          end_location: formData.endLocation,
          status: editingTrip.status || 'scheduled',
          distance: editingTrip.distance || 0,
          purpose: formData.purpose,
          fuel_consumed: editingTrip.fuel_consumed || 0,
          notes: formData.notes,
          department_id: formData.departmentId,
          department_name: selectedDepartment ? selectedDepartment.name : undefined,
          passengers: Number(formData.passengers),
          companions: formData.companions,
          startOdometer: formData.startOdometer
        };
        await tripAPI.update(editingTrip.id, updateTrip);
      } else {
        const newTrip = {
          vehicle_id: formData.vehicleId,
          driver_id: formData.driverId || null,
          start_time: startDateTime.toISOString(),
          end_time: null,
          start_location: formData.startLocation,
          end_location: formData.endLocation,
          status: 'scheduled',
          distance: 0,
          purpose: formData.purpose,
          fuel_consumed: 0,
          notes: formData.notes,
          department_id: formData.departmentId,
          department_name: selectedDepartment ? selectedDepartment.name : undefined,
          passengers: Number(formData.passengers),
          companions: formData.companions,
          startOdometer: formData.startOdometer
        };
        await tripAPI.create(newTrip);
      }
      
      // Refresh trips data
      const updatedTrips = await tripAPI.getAll();
      setTrips(updatedTrips);
      
      // Reset form and close modal
      setFormData({
        purpose: '',
        vehicleId: '',
        driverId: '',
        startLocation: '',
        endLocation: '',
        date: '',
        time: '',
        departmentId: '',
        passengers: 1,
        notes: '',
        companions: '',
        startOdometer: ''
      });
      
      setShowMovementOrderForm(false);
      setEditingTrip(null);
      alert(editingTrip ? 'تم تعديل الرحلة بنجاح' : 'تم إنشاء أمر الحركة بنجاح');
    } catch (error) {
      console.error('Error saving trip:', error);
      alert('حدث خطأ في حفظ بيانات الرحلة');
    }
  };

  const openEditTrip = (trip: any) => {
    setOpenMenuTripId(null);
    setEditingTrip(trip);
    const dt = new Date(trip.start_time);
    
    // Get local date components to avoid timezone issues
    const year = dt.getFullYear();
    const month = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;
    
    const hours = String(dt.getHours()).padStart(2, '0');
    const minutes = String(dt.getMinutes()).padStart(2, '0');
    const timeStr = `${hours}:${minutes}`;
    
    setFormData({
      purpose: trip.purpose || '',
      vehicleId: trip.vehicle_id || '',
      driverId: trip.driver_id || '',
      startLocation: trip.start_location || '',
      endLocation: trip.end_location || '',
      date: dateStr,
      time: timeStr,
      departmentId: trip.department_id || '',
      passengers: trip.passengers || 1,
      notes: trip.notes || '',
      companions: trip.companions || '',
      startOdometer: trip.startOdometer || ''
    });
    setShowMovementOrderForm(true);
  };

  const handleDeleteTrip = async (tripId: string) => {
    setOpenMenuTripId(null);
    const confirmDelete = window.confirm('هل تريد حذف هذه الرحلة؟');
    if (!confirmDelete) return;
    try {
      await tripAPI.delete(tripId);
      const updatedTrips = await tripAPI.getAll();
      setTrips(updatedTrips);
      alert('تم حذف الرحلة بنجاح');
    } catch (error) {
      console.error('Error deleting trip:', error);
      alert('حدث خطأ أثناء حذف الرحلة');
    }
  };

  // Print movement order function for existing trip
  const printExistingTrip = (trip: any) => {
    // Get vehicle and driver details
    const vehicle = vehicles.find(v => v.id === trip.vehicle_id);
    const driver = trip.driver_id ? drivers.find(d => d.id === trip.driver_id) : null;
    
    // Format the date in Arabic
    let useDate = new Date();
    
    // Check if trip has a valid date and it's not the default 01/01/0001
    if (trip.start_time) {
      // Use UTC parsing to avoid timezone issues
      const tripDate = new Date(trip.start_time + 'Z'); // Ensure UTC
      // Check if it's not an invalid date or the default date
      if (!isNaN(tripDate.getTime()) && tripDate.getFullYear() > 1900) {
        useDate = tripDate;
      }
    }
    
    const year = useDate.getFullYear();
    const month = useDate.getMonth() + 1;
    const day = useDate.getDate();
    
    // Get day name in Arabic
    const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const dayName = dayNames[useDate.getDay()];
    
    // Convert numbers to Arabic numerals
    const toArabicNumerals = (num: number | string) => {
      const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
      return num.toString().split('').map(digit => {
        if (/\d/.test(digit)) {
          return arabicNumerals[parseInt(digit)];
        }
        return digit;
      }).join('');
    };
    
    // Format date with Arabic numerals
    const arabicDay = toArabicNumerals(day);
    const arabicMonth = toArabicNumerals(month);
    const arabicYear = toArabicNumerals(year);
    
    // Convert vehicle plate number to Arabic numerals if available
    const arabicPlateNumber = vehicle ? toArabicNumerals(vehicle.plate_number) : '٨١٥';
    
    // Convert time to Arabic format
    const formatTimeInArabic = (timeStr: string) => {
      if (!timeStr) return '';
      
      const time = new Date(timeStr);
      let hours = time.getHours();
      const minutes = time.getMinutes();
      
      // Determine AM/PM in Arabic
      const isPM = hours >= 12;
      const period = isPM ? 'مساءً' : 'صباحاً';
      
      // Convert to 12-hour format
      if (hours > 12) hours -= 12;
      if (hours === 0) hours = 12;
      
      // Convert to Arabic numerals
      let timeText = toArabicNumerals(hours);
      
      // Add minutes if not zero
      if (minutes > 0) {
        if (minutes === 30) {
          timeText += ' ونصف';
        } else {
          timeText += ':' + toArabicNumerals(minutes.toString().padStart(2, '0'));
        }
      }
      
      return `${timeText} ${period}`;
    };
    
    const arabicTime = formatTimeInArabic(trip.start_time);
    
    // Create a new window
    const printWindow = window.open('', '_blank');
    
    if (!printWindow) {
      alert('يرجى السماح بالنوافذ المنبثقة لطباعة أمر الحركة');
      return;
    }
    
    // Set the content of the new window
    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8">
          <title>  </title>
          <style>
            @page {
              size: A4;
              margin: 0.3cm;
            }
            body {
              font-family: 'Cairo', sans-serif;
              font-size: 16px;
              line-height: 1.3;
              direction: rtl;
              margin: 0;
              padding: 0;
              background: white;
              color: black;
              width: 100vw;
              height: 100vh;
            }
            .main-container {
              width: calc(100% - 0.6cm);
              height: calc(100vh - 0.6cm);
              margin: 0.3cm;
              padding: 20px;
              border: 3px solid #000;
              background: white;
              box-sizing: border-box;
            }
            .header {
              text-align: center;
              margin-bottom: 20px;
              border-bottom: 2px solid #000;
              padding-bottom: 10px;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 8px;
            }
            .subtitle {
              font-size: 16px;
              margin-bottom: 5px;
            }
            .form-layout {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 8px;
            }
            .form-layout td {
              padding: 3px 6px;
              border: none;
              vertical-align: middle;
              font-size: 16px;
            }
            .label {
              font-weight: 600;
              white-space: nowrap;
              font-size: 16px;
              color: #333;
            }
            .value-line {
              border-bottom: 1px solid #333;
              min-height: 18px;
              display: inline-block;
              min-width: 80px;
              margin: 0 6px;
              font-size: 16px;
              padding: 1px 3px;
            }
            .dotted-line {
              border-bottom: 1px dotted #666;
              height: 1px;
              margin: 8px 0;
            }
            .approval-section {
              text-align: center;
              margin: 10px 0;
              font-weight: bold;
              font-size: 18px;
              background: #f0f0f0;
              padding: 6px;
              border-radius: 5px;
            }
            .two-column-table {
              width: 100%;
              border-collapse: collapse;
              margin: 8px 0;
            }
            .two-column-table td {
              width: 50%;
              padding: 4px 8px;
              vertical-align: top;
              border: none;
              font-size: 16px;
            }
            .route-section {
              border: 1px solid #333;
              border-radius: 5px;
              padding: 15px;
              margin: 10px 0;
              background: #f8f8f8;
              min-height: 80px;
              font-size: 16px;
            }
            .bottom-section {
              margin-top: 15px;
              font-size: 16px;
            }
            .signature-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }
            .signature-table td {
              width: 33.33%;
              text-align: center;
              padding: 8px;
              border: none;
              font-size: 16px;
              background: #f9f9f9;
              border-radius: 5px;
            }
            .signature-line {
              border-top: 1px solid #333;
              margin-top: 20px;
              padding-top: 4px;
              font-size: 14px;
              font-weight: 600;
            }
            @media print {
              @page {
                margin: 0.3cm;
                size: A4;
                @top-left { content: none; }
                @top-center { content: none; }
                @top-right { content: none; }
                @bottom-left { content: none; }
                @bottom-center { content: none; }
                @bottom-right { content: none; }
              }
              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                font-size: 14px;
                margin: 0;
                padding: 0;
                width: 100%;
                height: 100vh;
              }
              .main-container {
                width: calc(100% - 0.6cm);
                height: calc(100vh - 0.6cm);
                margin: 0.3cm;
                padding: 15px;
                border: 3px solid #000 !important;
                background: white;
                box-sizing: border-box;
              }
              button {
                display: none !important;
              }
              .no-print {
                display: none !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="main-container">
            <div class="header">
              <div class="title">أمر تشغيل مركبة</div>
              <div class="subtitle">***************</div>
            </div>

          <table class="form-layout">
            <tr>
              <td class="label">مسلسل: لسنة ${arabicYear}</td>
              <td class="label">الموافق:</td>
              <td class="value-line">${arabicDay}/${arabicMonth}/${arabicYear}</td>
              <td class="label">بتاريخ اليوم:</td>
              <td class="value-line">${dayName}</td>
            </tr>
            <tr>
              <td class="label">السائق:</td>
              <td class="value-line" colspan="2">${driver ? driver.name : 'غير محدد'}</td>
              <td class="label">السيارة رقم:</td>
              <td class="value-line">${arabicPlateNumber}</td>
            </tr>
            <tr>
              <td class="label">عداد السيارة عند الخروج:</td>
              <td class="value-line">${trip.startOdometer ? toArabicNumerals(trip.startOdometer) : ''}</td>
              <td class="label">الجهة الطالبة:</td>
              <td class="value-line" colspan="2">${trip.start_location || 'غير محدد'}</td>
            </tr>
            <tr>
              <td class="label">وقت بدء المأمورية:</td>
              <td class="value-line">${arabicTime || 'غير محدد'}</td>
              <td class="label">مرافق المأمورية:</td>
              <td class="value-line" colspan="2">${trip.companions || 'موظفي هيئة قضايا الدولة'}</td>
            </tr>
          </table>

          
          <div class="route-section">
            <strong style="font-size: 18px; color: #333;">خط السير:</strong><br>
            <div style="margin-top: 12px; line-height: 1.5; padding: 8px; background: white; border-radius: 3px; min-height: 40px;">
              <div>${trip.notes || 'لا توجد ملاحظات إضافية'}</div>
            </div>
          </div>

          <div class="dotted-line"></div>

          <table class="form-layout">
            <tr>
              <td class="label">توقيع السائق:</td>
              <td class="value-line"></td>
              <td class="label">توقيع المسئول عن التشغيل:</td>
              <td class="value-line"></td>
            </tr>
          </table>

          <div class="approval-section">
            يُعتمد
          </div>

          <div class="dotted-line"></div>

          <table class="two-column-table">
            <tr>
              <td style="background: #f9f9f9; border-radius: 5px; padding: 8px;">
                <strong style="color: #555; font-size: 16px;">معلومات إنهاء المهمة:</strong><br><br>
                <div style="margin-bottom: 6px;">وقت إنتهاء المأمورية: </div>
                <div style="margin-bottom: 6px;">المسافة المقطوعة بالكيلومتر: </div>
              </td>
              <td style="background: #f9f9f9; border-radius: 5px; padding: 8px;">
                <strong style="color: #555; font-size: 16px;">بيانات العودة:</strong><br><br>
                <div style="margin-bottom: 6px;">عداد السيارة عند العودة: </div>
              </td>
            </tr>
          </table>

          <table class="signature-table">
            <tr>
              <td>
                <div class="signature-line">توقيع السائق</div>
              </td>
              <td>
                <div class="signature-line">توقيع المسئول عن التشغيل</div>
              </td>
            </tr>
          </table>
          
          </div>

          <script>
            function printDocument() {
              window.print();
            }
            
            // Auto print when page loads
            window.onload = function() {
              setTimeout(() => {
                window.print();
              }, 500);
            };
          </script>
        </body>
      </html>
    `);
    
    // Close the document and focus for printing
    printWindow.document.close();
    printWindow.focus();
  };

  // Print movement order function
  const printMovementOrder = () => {
    // Get vehicle and driver details
    const vehicle = vehicles.find(v => v.id === formData.vehicleId);
    const driver = formData.driverId ? drivers.find(d => d.id === formData.driverId) : null;
    
    // Format the date in Arabic
    let useDate = new Date();
    
    // Check if formData.date is provided and not the default 01/01/0001
    if (formData.date && formData.date !== '0001-01-01' && formData.date !== '') {
      // Parse date manually to avoid timezone issues
      const dateParts = formData.date.split('-');
      if (dateParts.length === 3) {
        const year = parseInt(dateParts[0]);
        const month = parseInt(dateParts[1]) - 1; // Month is 0-indexed
        const day = parseInt(dateParts[2]);
        const selectedDate = new Date(year, month, day);
        
        // Check if it's not an invalid date or the default date
        if (!isNaN(selectedDate.getTime()) && selectedDate.getFullYear() > 1900) {
          useDate = selectedDate;
        }
      }
    }
    
    const year = useDate.getFullYear();
    const month = useDate.getMonth() + 1;
    const day = useDate.getDate();
    
    // Get day name in Arabic
    const dayNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const dayName = dayNames[useDate.getDay()];
    
    // Convert numbers to Arabic numerals
    const toArabicNumerals = (num: number | string) => {
      const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
      return num.toString().split('').map(digit => {
        if (/\d/.test(digit)) {
          return arabicNumerals[parseInt(digit)];
        }
        return digit;
      }).join('');
    };
    
    // Format date with Arabic numerals
    const arabicDay = toArabicNumerals(day);
    const arabicMonth = toArabicNumerals(month);
    const arabicYear = toArabicNumerals(year);
    
    // Convert vehicle plate number to Arabic numerals if available
    const arabicPlateNumber = vehicle ? toArabicNumerals(vehicle.plate_number) : '٨١٥';
    
    // Convert time to Arabic format
    const formatTimeInArabic = (timeStr: string) => {
      if (!timeStr) return '';
      
      const time = new Date(`2000-01-01T${timeStr}`);
      let hours = time.getHours();
      const minutes = time.getMinutes();
      
      // Determine AM/PM in Arabic
      const isPM = hours >= 12;
      const period = isPM ? 'مساءً' : 'صباحاً';
      
      // Convert to 12-hour format
      if (hours > 12) hours -= 12;
      if (hours === 0) hours = 12;
      
      // Convert to Arabic numerals
      let timeText = toArabicNumerals(hours);
      
      // Add minutes if not zero
      if (minutes > 0) {
        if (minutes === 30) {
          timeText += ' ونصف';
        } else {
          timeText += ':' + toArabicNumerals(minutes.toString().padStart(2, '0'));
        }
      }
      
      return `${timeText} ${period}`;
    };
    
    const arabicTime = formatTimeInArabic(formData.time);
    
    // Create a new window
    const printWindow = window.open('', '_blank');
    
    if (!printWindow) {
      alert('يرجى السماح بالنوافذ المنبثقة لطباعة أمر الحركة');
      return;
    }
    
    // Set the content of the new window
    printWindow.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8">
          <title>  </title>
          <style>
            @page {
              size: A4;
              margin: 0.3cm;
            }
            body {
              font-family: 'Cairo', sans-serif;
              font-size: 16px;
              line-height: 1.3;
              direction: rtl;
              margin: 0;
              padding: 0;
              background: white;
              color: black;
              width: 100vw;
              height: 100vh;
            }
            .main-container {
              width: calc(100% - 0.6cm);
              height: calc(100vh - 0.6cm);
              margin: 0.3cm;
              padding: 20px;
              border: 3px solid #000;
              background: white;
              box-sizing: border-box;
            }
            .header {
              text-align: center;
              margin-bottom: 20px;
              border-bottom: 2px solid #000;
              padding-bottom: 10px;
            }
            .title {
              font-size: 24px;
              font-weight: bold;
              margin-bottom: 8px;
            }
            .subtitle {
              font-size: 16px;
              margin-bottom: 5px;
            }
            .form-layout {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 8px;
            }
            .form-layout td {
              padding: 3px 6px;
              border: none;
              vertical-align: middle;
              font-size: 16px;
            }
            .label {
              font-weight: 600;
              white-space: nowrap;
              font-size: 16px;
              color: #333;
            }
            .value-line {
              border-bottom: 1px solid #333;
              min-height: 18px;
              display: inline-block;
              min-width: 80px;
              margin: 0 6px;
              font-size: 16px;
              padding: 1px 3px;
            }
            .dotted-line {
              border-bottom: 1px dotted #666;
              height: 1px;
              margin: 8px 0;
            }
            .approval-section {
              text-align: center;
              margin: 10px 0;
              font-weight: bold;
              font-size: 18px;
              background: #f0f0f0;
              padding: 6px;
              border-radius: 5px;
            }
            .two-column-table {
              width: 100%;
              border-collapse: collapse;
              margin: 8px 0;
            }
            .two-column-table td {
              width: 50%;
              padding: 4px 8px;
              vertical-align: top;
              border: none;
              font-size: 16px;
            }
            .route-section {
              border: 1px solid #333;
              border-radius: 5px;
              padding: 15px;
              margin: 10px 0;
              background: #f8f8f8;
              min-height: 80px;
              font-size: 16px;
            }
            .bottom-section {
              margin-top: 15px;
              font-size: 16px;
            }
            .signature-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
            }
            .signature-table td {
              width: 33.33%;
              text-align: center;
              padding: 8px;
              border: none;
              font-size: 16px;
              background: #f9f9f9;
              border-radius: 5px;
            }
            .signature-line {
              border-top: 1px solid #333;
              margin-top: 20px;
              padding-top: 4px;
              font-size: 14px;
              font-weight: 600;
            }
            @media print {
              @page {
                margin: 0.3cm;
                size: A4;
                /* إزالة جميع headers و footers */
                @top-left { content: none; }
                @top-center { content: none; }
                @top-right { content: none; }
                @bottom-left { content: none; }
                @bottom-center { content: none; }
                @bottom-right { content: none; }
                @top-left-corner { content: none; }
                @top-right-corner { content: none; }
                @bottom-left-corner { content: none; }
                @bottom-right-corner { content: none; }
              }
              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
                font-size: 14px;
                margin: 0;
                padding: 0;
                width: 100%;
                height: 100vh;
              }
              .main-container {
                width: calc(100% - 0.6cm);
                height: calc(100vh - 0.6cm);
                margin: 0.3cm;
                padding: 15px;
                border: 3px solid #000 !important;
                background: white;
                box-sizing: border-box;
              }
              /* إخفاء URL وتاريخ الطباعة بشكل قوي */
              html {
                -webkit-print-color-adjust: exact;
              }
              /* إزالة أي محتوى في header/footer */
              @page :first {
                margin-top: 0;
                @top-left { content: ""; }
                @top-center { content: ""; } 
                @top-right { content: ""; }
              }
              .signature-table td, .two-column-table td {
                background: white !important;
                border: 1px solid #ddd !important;
              }
              button {
                display: none !important;
              }
              .no-print {
                display: none !important;
              }
              /* إخفاء أي عناصر إضافية قد تظهر */
              * {
                box-shadow: none !important;
                text-shadow: none !important;
              }
            }
          </style>
        </head>
        <body>
          <div class="main-container">
            <div class="header">
              <div class="title">أمر تشغيل مركبة</div>
              <div class="subtitle">***************</div>
            </div>

          <table class="form-layout">
            <tr>
              <td class="label">مسلسل: لسنة ${arabicYear}</td>
              <td class="label">الموافق:</td>
              <td class="value-line">${arabicDay}/${arabicMonth}/${arabicYear}</td>
              <td class="label">بتاريخ اليوم:</td>
              <td class="value-line">${dayName}</td>
            </tr>
            <tr>
              <td class="label">السائق:</td>
              <td class="value-line" colspan="2">${driver ? driver.name : 'هاني محمود صالح'}</td>
              <td class="label">السيارة رقم:</td>
              <td class="value-line">${arabicPlateNumber}</td>
            </tr>
            <tr>
              <td class="label">عداد السيارة عند الخروج:</td>
              <td class="value-line">${formData.startOdometer ? toArabicNumerals(formData.startOdometer) : ''}</td>
              <td class="label">الجهة الطالبة:</td>
              <td class="value-line" colspan="2">${formData.startLocation || 'غير محدد'}</td>
            </tr>
            <tr>
              <td class="label">وقت بدء المأمورية:</td>
              <td class="value-line">${arabicTime || 'غير محدد'}</td>
              <td class="label">مرافق المأمورية:</td>
              <td class="value-line" colspan="2">${formData.companions || 'موظفي هيئة قضايا الدولة'}</td>
            </tr>
          </table>

          
          <div class="route-section">
            <strong style="font-size: 18px; color: #333;">خط السير:</strong><br>
            <div style="margin-top: 12px; line-height: 1.5; padding: 8px; background: white; border-radius: 3px; min-height: 40px;">
              <div>${formData.notes || 'لا يوجد خط سير متوفر'}</div>
            </div>
          </div>

          <div class="dotted-line"></div>

          <table class="form-layout">
            <tr>
              <td class="label">توقيع السائق:</td>
              <td class="value-line"></td>
              <td class="label">توقيع المسئول عن التشغيل:</td>
              <td class="value-line"></td>
            </tr>
          </table>

          <div class="approval-section">
            يُعتمد
          </div>

          <div class="dotted-line"></div>

          <table class="two-column-table">
            <tr>
              <td style="background: #f9f9f9; border-radius: 5px; padding: 8px;">
                <strong style="color: #555; font-size: 16px;">معلومات إنهاء المهمة:</strong><br><br>
                <div style="margin-bottom: 6px;">وقت إنتهاء المأمورية: </div>
                <div style="margin-bottom: 6px;">المسافة المقطوعة بالكيلومتر: </div>
              </td>
              <td style="background: #f9f9f9; border-radius: 5px; padding: 8px;">
                <strong style="color: #555; font-size: 16px;">بيانات العودة:</strong><br><br>
                <div style="margin-bottom: 6px;">عداد السيارة عند العودة: </div>
              </td>
            </tr>
          </table>

          <table class="signature-table">
            <tr>
              <td>
                <div class="signature-line">توقيع السائق</div>
              </td>
              <td>
                <div class="signature-line">توقيع المسئول عن التشغيل</div>
              </td>
            </tr>
          </table>
          
          </div> <!-- إغلاق main-container -->

          <script>
            // إزالة header و footer عند الطباعة
            window.addEventListener('beforeprint', function() {
              document.title = '';
              // إزالة أي meta tags قد تؤثر على الطباعة
              const metaTags = document.getElementsByTagName('meta');
              for (let i = 0; i < metaTags.length; i++) {
                if (metaTags[i].name === 'date' || metaTags[i].name === 'url') {
                  metaTags[i].remove();
                }
              }
              
              // إزالة URL من الطباعة
              const baseTag = document.createElement('base');
              baseTag.href = '';
              document.head.appendChild(baseTag);
              
              // إخفاء أي محتوى غير مرغوب
              const style = document.createElement('style');
              style.innerHTML = \`
                @media print {
                  @page { 
                    margin: 0.3cm !important;
                    @top-left { content: '' !important; }
                    @top-center { content: '' !important; }
                    @top-right { content: '' !important; }
                    @bottom-left { content: '' !important; }
                    @bottom-center { content: '' !important; }
                    @bottom-right { content: '' !important; }
                  }
                }
              \`;
              document.head.appendChild(style);
            });
            
            window.addEventListener('afterprint', function() {
              // لا حاجة لإرجاع شيء
            });
            
            // دالة طباعة محسّنة
            function printDocument() {
              // إخفاء عنوان الصفحة وURL
              const originalTitle = document.title;
              document.title = '';
              
              // إزالة أي base tags موجودة
              const existingBases = document.querySelectorAll('base');
              existingBases.forEach(base => base.remove());
              
              // إضافة style مؤقت لإزالة headers
              const style = document.createElement('style');
              style.textContent = \`
                @media print {
                  @page { 
                    margin: 0.3cm !important; 
                    size: A4 !important;
                    @top-left { content: "" !important; }
                    @top-center { content: "" !important; }
                    @top-right { content: "" !important; }
                    @bottom-left { content: "" !important; }
                    @bottom-center { content: "" !important; }
                    @bottom-right { content: "" !important; }
                  }
                  body { 
                    margin: 0;
                    padding: 0;
                    width: 100%;
                    height: 100vh;
                  }
                  .main-container {
                    border: 3px solid #000 !important;
                    padding: 15px;
                    width: calc(100% - 0.6cm);
                    height: calc(100vh - 0.6cm);
                    margin: 0.3cm;
                    box-sizing: border-box;
                  }
                }
              \`;
              document.head.appendChild(style);
              
              // طباعة
              setTimeout(() => {
                window.print();
                // إزالة الـ style المؤقت
                document.head.removeChild(style);
                document.title = originalTitle;
              }, 100);
            }
          </script>
          
          <button onclick="printDocument()" class="no-print" style="margin-top: 20px; padding: 10px 20px; background: #333; color: white; border: none; cursor: pointer; display: block; margin-left: auto; margin-right: auto; border-radius: 4px;">
            طباعة
          </button>
        </body>
      </html>
    `);
    
    // Close the document and focus for printing
    printWindow.document.close();
    printWindow.focus();
  };

  // Filter the trips based on search term and filters
  const filteredTrips = trips.filter(trip => {
    const vehicle = vehicles.find(v => v.id === trip.vehicle_id);
    const driver = drivers.find(d => d.id === trip.driver_id);
    
    const matchesSearch = 
      (vehicle ? vehicle.plate_number.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (driver ? driver.name.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      trip.start_location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (trip.end_location ? trip.end_location.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      trip.purpose.toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesStatus = filterStatus ? trip.status === filterStatus : true;
    const matchesDepartment = filterDepartment ? trip.department_id === filterDepartment : true;
    
    return matchesSearch && matchesStatus && matchesDepartment;
  });

  // Group trips by date for timeline view
  const groupedTrips = useMemo(() => {
    const grouped: GroupedTrips = {};
    
    filteredTrips.forEach(trip => {
      const date = new Date(trip.start_time).toISOString().split('T')[0];
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(trip);
    });
    
    // Sort each day's trips by start time
    Object.keys(grouped).forEach(date => {
      grouped[date].sort((a, b) => {
        return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
      });
    });
    
    return grouped;
  }, [filteredTrips]);

  // Sort dates for the timeline
  const sortedDates = useMemo(() => {
    return Object.keys(groupedTrips).sort();
  }, [groupedTrips]);

  // Get department name from ID
  const getDepartmentName = (departmentId: string) => {
    const department = departments.find(dept => dept.id === departmentId);
    return department ? department.name : 'غير معروف';
  };

  // Get driver name
  const getDriverName = (driverId: string | null) => {
    if (!driverId) return 'غير مُعين';
    const driver = drivers.find(driver => driver.id === driverId);
    return driver ? driver.name : 'غير معروف';
  };

  // Get vehicle plate number
  const getVehiclePlate = (vehicleId: string) => {
    const vehicle = vehicles.find(vehicle => vehicle.id === vehicleId);
    return vehicle ? vehicle.plate_number : 'غير معروف';
  };

  // Format date to a more readable format
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };

  // Format time from the ISO string
  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return new Intl.DateTimeFormat('ar-AE', { hour: '2-digit', minute: '2-digit' }).format(date);
  };

  // Calculate trip duration
  const calculateDuration = (startTime: string, endTime: string | null) => {
    if (!endTime) return 'جارية';
    
    const start = new Date(startTime).getTime();
    const end = new Date(endTime).getTime();
    const durationMs = end - start;
    
    const hours = Math.floor(durationMs / (1000 * 60 * 60));
    const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
    
    if (hours === 0) {
      return `${minutes} دقيقة`;
    } else {
      return `${hours} ساعة ${minutes > 0 ? `و ${minutes} دقيقة` : ''}`;
    }
  };

  // Render status badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <Check className="w-3 h-3 ml-1 text-white" />
            مكتملة
          </span>
        );
      case 'in-progress':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <Clock className="w-3 h-3 ml-1 text-white" />
            جارية
          </span>
        );
      case 'scheduled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <Calendar className="w-3 h-3 ml-1 text-white" />
            مجدولة
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <X className="w-3 h-3 ml-1 text-white" />
            ملغاة
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            {status}
          </span>
        );
    }
  };

  // Add custom styling for date and time inputs
  useEffect(() => {
    // Add a style tag to the document head
    const style = document.createElement('style');
    style.innerHTML = `
      .date-input::-webkit-calendar-picker-indicator,
      .time-input::-webkit-calendar-picker-indicator {
        filter: invert(1) brightness(100%);
      }
    `;
    document.head.appendChild(style);

    // Cleanup function to remove the style tag when component unmounts
    return () => {
      document.head.removeChild(style);
    };
  }, []);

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
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">الرحلات</h1>
        <div className="flex space-x-2 rtl:space-x-reverse">
          <button 
            className={`px-3 py-1 rounded-md ${viewMode === 'timeline' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-200 text-gray-700 dark:bg-[#101010] dark:text-gray-300'}`}
            onClick={() => setViewMode('timeline')}
          >
            عرض زمني
          </button>
          <button 
            className={`px-3 py-1 rounded-md ${viewMode === 'list' ? 'bg-[#1a1a1a] text-white' : 'bg-gray-200 text-gray-700 dark:bg-[#101010] dark:text-gray-300'}`}
            onClick={() => setViewMode('list')}
          >
            قائمة
          </button>
          <button 
            className="btn bg-[#101010] text-white hover:bg-[#252525] inline-flex items-center mr-2 dark:bg-[#101010] dark:hover:bg-[#252525]"
            onClick={() => { setEditingTrip(null); setShowMovementOrderForm(!showMovementOrderForm); }}
          >
            <Plus className="w-4 h-4 ml-2 text-white" />
            أمر الحركة
          </button>
        </div>
      </div>

      {/* Movement Order Form Modal */}
      {showMovementOrderForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowMovementOrderForm(false)}
          >
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 dark:bg-[#040404] opacity-75"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            <div 
              className="inline-block align-bottom card-bg rounded-lg text-right overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full p-6 dark:bg-[#101010]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <button
                  onClick={() => setShowMovementOrderForm(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">{editingTrip ? 'تعديل أمر الحركة' : 'أمر الحركة'}</h3>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Purpose */}
                <div>
                  <label htmlFor="purpose" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    الغرض من الرحلة
                  </label>
                  <input
                    type="text"
                    id="purpose"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="الغرض من الرحلة"
                    required
                    value={formData.purpose}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Vehicle */}
                <div>
                  <label htmlFor="vehicleId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    المركبة
                  </label>
                  <select
                    id="vehicleId"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    required
                    value={formData.vehicleId}
                    onChange={handleInputChange}
                  >
                    <option value="">اختر المركبة</option>
                    {vehicles.map(vehicle => (
                      <option key={vehicle.id} value={vehicle.id}>
                        {vehicle.plate_number} - {vehicle.model}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Driver */}
                <div>
                  <label htmlFor="driverId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    السائق
                  </label>
                  <select
                    id="driverId"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={formData.driverId}
                    onChange={handleInputChange}
                  >
                    <option value="">اختر السائق</option>
                    {drivers.map(driver => (
                      <option key={driver.id} value={driver.id}>
                        {driver.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Start and End Locations */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="startLocation" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      نقطة الانطلاق
                    </label>
                    <input
                      type="text"
                      id="startLocation"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="نقطة الانطلاق"
                      required
                      value={formData.startLocation}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div>
                    <label htmlFor="endLocation" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الوجهة
                    </label>
                    <input
                      type="text"
                      id="endLocation"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="الوجهة"
                      required
                      value={formData.endLocation}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                {/* Date and Time */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      التاريخ
                    </label>
                    <input
                      type="date"
                      id="date"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      required
                      value={formData.date}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div>
                    <label htmlFor="time" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الوقت
                    </label>
                    <input
                      type="time"
                      id="time"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white time-input"
                      required
                      value={formData.time}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                {/* Department */}
                <div>
                  <label htmlFor="departmentId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    الفرع
                  </label>
                  <select
                    id="departmentId"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    required
                    value={formData.departmentId}
                    onChange={handleInputChange}
                  >
                    <option value="">اختر الفرع</option>
                    {departments.map(department => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Number of Passengers */}
                <div>
                  <label htmlFor="passengers" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    عدد الركاب
                  </label>
                  <input
                    type="number"
                    id="passengers"
                    min="1"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="عدد الركاب"
                    required
                    value={formData.passengers}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Companions */}
                <div>
                  <label htmlFor="companions" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    مرافق المأمورية
                  </label>
                  <input
                    type="text"
                    id="companions"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="مرافق المأمورية"
                    value={formData.companions}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Start Odometer */}
                <div>
                  <label htmlFor="startOdometer" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    عداد السيارة عند الخروج
                  </label>
                  <input
                    type="number"
                    id="startOdometer"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="عداد السيارة عند الخروج"
                    value={formData.startOdometer}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Notes */}
                <div>
                  <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    خط السير
                  </label>
                  <textarea
                    id="notes"
                    rows={4}
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="إضافية خط السير"
                    value={formData.notes}
                    onChange={handleInputChange}
                  ></textarea>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]"
                    onClick={() => { setShowMovementOrderForm(false); setEditingTrip(null); }}
                  >
                    إلغاء
                  </button>
                  <button
                    type="button"
                    className="btn ml-2 mr-2 inline-flex items-center bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]"
                    onClick={printMovementOrder}
                  >
                    <Printer className="w-4 h-4 ml-2 text-white" />
                    طباعة
                  </button>
                  <button
                    type="submit"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]"
                  >
                    {editingTrip ? 'حفظ التعديلات' : 'إصدار أمر الحركة'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="rounded-lg shadow-lg bg-transparent">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Search */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400 dark:text-white" />
            </div>
            <input
              type="text"
              className="input pl-10 dark:bg-[#1a1a1a] dark:border-transparent"
              placeholder="البحث عن رحلات..."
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
                setShowDepartmentDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 dark:text-white ml-2" />
                <span>{filterStatus ? `الحالة: ${filterStatus === 'completed' ? 'مكتملة' : filterStatus === 'in-progress' ? 'جارية' : filterStatus === 'scheduled' ? 'مجدولة' : 'ملغاة'}` : 'تصفية حسب الحالة'}</span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400 dark:text-white" />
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
                  جارية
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

          {/* Department Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowDepartmentDropdown(!showDepartmentDropdown);
                setShowStatusDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 dark:text-white ml-2" />
                <span>
                  {filterDepartment 
                    ? `الفرع: ${getDepartmentName(filterDepartment)}` 
                    : 'تصفية حسب الفرع'}
                </span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400 dark:text-white" />
            </button>
            {showDepartmentDropdown && (
              <div className="absolute z-10 mt-1 w-full card-bg shadow-lg rounded-md py-1">
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterDepartment(null);
                    setShowDepartmentDropdown(false);
                  }}
                >
                   جميع الفروع
                </button>
                {departments.map((department) => (
                  <button
                    key={department.id}
                    className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                    onClick={() => {
                      setFilterDepartment(department.id);
                      setShowDepartmentDropdown(false);
                    }}
                  >
                    {department.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewMode === 'timeline' ? (
        /* Timeline View */
        <div className="space-y-4">
          {sortedDates.length > 0 ? (
            sortedDates.map(date => (
              <div key={date} className="card-bg rounded-lg shadow border-0 dark:border-0">
                <div className="bg-gray-50 dark:bg-[#1a1a1a] p-4 border-0 dark:border-0">
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white">{formatDate(date)}</h3>
                </div>
                <div className="divide-y-0 divide-transparent dark:divide-transparent">
                  {groupedTrips[date].map(trip => (
                    <div key={trip.id} className="p-4 hover:bg-[#f7ede0] transition-colors relative">
                      <div className="flex items-start justify-between">
                        <div className="flex items-start space-x-4 rtl:space-x-reverse">
                          <div className="flex-shrink-0 h-12 w-12 bg-[#f3eadf] rounded-md flex items-center justify-center">
                            <Car className="h-7 w-7 text-gray-500 dark:text-white" />
                          </div>
                          <div>
                            <div className="flex items-center space-x-2 rtl:space-x-reverse">
                              <span className="text-sm font-medium text-[#43382d]">
                                {trip.purpose}
                              </span>
                              {renderStatusBadge(trip.status)}
                            </div>
                            <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                              <span className="inline-block ml-3">
                                <span className="font-medium">المركبة:</span> {getVehiclePlate(trip.vehicle_id)}
                              </span>
                              <span className="inline-block ml-3">
                                <span className="font-medium">السائق:</span> {getDriverName(trip.driver_id)}
                              </span>
                              <span className="inline-block">
                                <span className="font-medium">الفرع:</span> {getDepartmentName(trip.department_id)}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                              <span className="inline-block ml-3">
                                <span className="font-medium">من:</span> {trip.start_location}
                              </span>
                              <span className="inline-block">
                                <span className="font-medium">إلى:</span> {trip.end_location || 'غير محدد'}
                              </span>
                            </div>
                            <div className="mt-1 text-sm text-gray-600 dark:text-gray-400">
                              <span className="inline-block ml-3">
                                <span className="font-medium">الوقت:</span> {formatTime(trip.start_time)}
                              </span>
                              {trip.end_time && (
                                <span className="inline-block ml-3">
                                  <span className="font-medium">المدة:</span> {calculateDuration(trip.start_time, trip.end_time)}
                                </span>
                              )}
                              {trip.distance && (
                                <span className="inline-block">
                                  <span className="font-medium">المسافة:</span> {trip.distance} كم
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="relative">
                          <button
                            onClick={() => setOpenMenuTripId(openMenuTripId === trip.id ? null : trip.id)}
                            className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white"
                            aria-haspopup="menu"
                            aria-expanded={openMenuTripId === trip.id}
                          >
                            <MoreHorizontal className="h-5 w-5" />
                          </button>
                          {openMenuTripId === trip.id && (
                            <div className="absolute left-0 mt-2 w-36 card-bg rounded-md shadow-lg py-1 z-10">
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => openEditTrip(trip)}
                              >
                                تعديل
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-blue-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {setOpenMenuTripId(null); printExistingTrip(trip);}}
                              >
                                طباعة
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => handleDeleteTrip(trip.id)}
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
              <Calendar className="h-12 w-12 text-gray-400 dark:text-white mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على رحلات</h3>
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
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                    الغرض
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                    المركبة / السائق
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                    التاريخ والوقت
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                    المسار
                  </th>
                  <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                    الحالة
                  </th>
                  <th scope="col" className="relative px-6 py-3">
                    <span className="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y-0 divide-transparent dark:divide-transparent">
                {filteredTrips.length > 0 ? (
                  filteredTrips.map(trip => (
                    <tr key={trip.id} className="hover:bg-[#f7ede0] border-0">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-[#43382d]">
                          {trip.purpose}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {getDepartmentName(trip.department_id)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-[#43382d]">
                          {getVehiclePlate(trip.vehicle_id)}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {getDriverName(trip.driver_id)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-[#43382d]">
                          {formatDate(trip.start_time.split('T')[0])}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {formatTime(trip.start_time)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-[#43382d]">
                          {trip.start_location}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {trip.end_location || 'غير محدد'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {renderStatusBadge(trip.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="relative inline-block text-left">
                          <button
                            onClick={() => setOpenMenuTripId(openMenuTripId === trip.id ? null : trip.id)}
                            className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white"
                            aria-haspopup="menu"
                            aria-expanded={openMenuTripId === trip.id}
                          >
                            <MoreHorizontal className="h-5 w-5 dark:text-white" />
                          </button>
                          {openMenuTripId === trip.id && (
                            <div className="origin-top-left absolute left-0 mt-2 w-36 card-bg rounded-md shadow-lg py-1 z-10">
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => openEditTrip(trip)}
                              >
                                تعديل
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-blue-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => {setOpenMenuTripId(null); printExistingTrip(trip);}}
                              >
                                طباعة
                              </button>
                              <button
                                className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                                onClick={() => handleDeleteTrip(trip.id)}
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
                      <Calendar className="h-12 w-12 text-gray-400 dark:text-white mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على رحلات</h3>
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

export default TripList;