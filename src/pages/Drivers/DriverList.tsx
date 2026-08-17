import React, { useState, useEffect } from 'react';
import { Plus, Search, Filter, ChevronDown, User, MoreHorizontal, Check, X, Clock } from 'lucide-react';
import { driverAPI, branchAPI, vehicleAPI } from '../../services/api';

const DriverList: React.FC = () => {
  const [drivers, setDrivers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterDepartment, setFilterDepartment] = useState<string | null>(null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [showAddDriverForm, setShowAddDriverForm] = useState(false);
  const [showEditDriverForm, setShowEditDriverForm] = useState(false);
  const [editingDriverId, setEditingDriverId] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    licenseNumber: '',
    licenseExpiry: '',
    contactNumber: '',
    email: '',
    status: 'active',
    assignedVehicleId: '',
    departmentId: '',
    hireDate: '',
    emergencyContact: {
      name: '',
      relationship: '',
      phone: '',
    }
  });
  const [editFormData, setEditFormData] = useState({
    name: '',
    email: '',
    contact_number: '',
    license_number: '',
    license_expiry: '',
    hire_date: '',
    status: 'active',
    department_id: '',
    assigned_vehicle_id: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    emergency_contact_relationship: '',
    rating: 0,
    violations: 0,
  });

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [driversData, departmentsDataRaw, vehiclesData] = await Promise.all([
          driverAPI.getAll(),
          branchAPI.getAll(),
          vehicleAPI.getAll()
        ]);
        setDrivers(driversData || []);
        // Map external branches to local { id, name }
        const departmentsData = Array.isArray(departmentsDataRaw) 
          ? departmentsDataRaw.map((b: any) => ({ id: String(b.BranchID), name: b.BranchName }))
          : [];
        setDepartments(departmentsData);
        setVehicles(vehiclesData || []);
        
        // Debug logging
        console.log('Departments:', departmentsData);
        console.log('Vehicles:', vehiclesData);
      } catch (error) {
        console.error('Error fetching data:', error);
        setError('فشل في تحميل البيانات. يرجى المحاولة مرة أخرى.');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Add custom styling for date inputs
  useEffect(() => {
    // Add a style tag to the document head
    const style = document.createElement('style');
    style.innerHTML = `
      .date-input::-webkit-calendar-picker-indicator {
        filter: invert(1) brightness(100%);
      }
    `;
    document.head.appendChild(style);

    // Cleanup function to remove the style tag when component unmounts
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  // Close row action menus on outside click
  useEffect(() => {
    const handleClick = () => setOpenActionMenuId(null);
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, []);

  // Handle input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    
    if (id.startsWith('emergencyContact.')) {
      // Handle emergencyContact nested object
      const field = id.split('.')[1];
      setFormData({
        ...formData,
        emergencyContact: {
          ...formData.emergencyContact,
          [field]: value
        }
      });
    } else {
      // Handle top level fields
      setFormData({
        ...formData,
        [id]: value
      });
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Helper function to validate and process dates
      const processDateValue = (dateString: string) => {
        if (!dateString || dateString === '') {
          return null;
        }
        
        // Check for invalid date patterns like "111111-11-11"
        if (dateString.match(/^\d{6}-\d{2}-\d{2}$/) || dateString === '111111-11-11') {
          return null;
        }
        
        // Try to parse the date
        const parsedDate = new Date(dateString);
        if (isNaN(parsedDate.getTime())) {
          return null;
        }
        
        // Check if year is reasonable (between 1900 and 2100)
        const year = parsedDate.getFullYear();
        if (year < 1900 || year > 2100) {
          return null;
        }
        
        return dateString;
      };

      // Map frontend field names to backend expected field names
      const driverData = {
        name: formData.name,
        license_number: formData.licenseNumber,
        license_expiry: processDateValue(formData.licenseExpiry),
        contact_number: formData.contactNumber,
        email: formData.email || null, // Make email optional
        status: formData.status,
        assigned_vehicle_id: formData.assignedVehicleId || null,
        department_id: formData.departmentId,
        hire_date: processDateValue(formData.hireDate),
        emergency_contact_name: formData.emergencyContact.name,
        emergency_contact_phone: formData.emergencyContact.phone,
        emergency_contact_relationship: formData.emergencyContact.relationship
      };
      
      // Submit to API
      await driverAPI.create(driverData);
      
      // Refresh the drivers list
      const updatedDrivers = await driverAPI.getAll();
      setDrivers(updatedDrivers);
      
      // Reset form and close modal
      setFormData({
        name: '',
        licenseNumber: '',
        licenseExpiry: '',
        contactNumber: '',
        email: '',
        status: 'active',
        assignedVehicleId: '',
        departmentId: '',
        hireDate: '',
        emergencyContact: {
          name: '',
          relationship: '',
          phone: ''
        }
      });
      
      setShowAddDriverForm(false);
      
      // Show success message
      alert('تم إضافة السائق بنجاح');
    } catch (error) {
      console.error('Error creating driver:', error);
      alert('فشل في إضافة السائق. يرجى المحاولة مرة أخرى.');
    }
  };

  // Edit form input changes
  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setEditFormData(prev => ({
      ...prev,
      [id]: id === 'rating' || id === 'violations' ? Number(value) : value,
    }));
  };

  // Open edit modal prefilled
  const openEditModal = (driver: any) => {
    setEditingDriverId(driver.id);
    setEditFormData({
      name: driver.name || '',
      email: driver.email || '',
      contact_number: driver.contact_number || '',
      license_number: driver.license_number || '',
      license_expiry: driver.license_expiry ? new Date(driver.license_expiry).toISOString().slice(0,10) : '',
      hire_date: driver.hire_date ? new Date(driver.hire_date).toISOString().slice(0,10) : '',
      status: driver.status || 'active',
      department_id: driver.department_id || '',
      assigned_vehicle_id: driver.assigned_vehicle_id || '',
      emergency_contact_name: driver.emergency_contact_name || '',
      emergency_contact_phone: driver.emergency_contact_phone || '',
      emergency_contact_relationship: driver.emergency_contact_relationship || '',
      rating: driver.rating || 0,
      violations: driver.violations || 0,
    });
    setShowEditDriverForm(true);
    setOpenActionMenuId(null);
  };

  // Submit edit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDriverId) return;
    try {
      await driverAPI.update(editingDriverId, editFormData);
      setDrivers(prev => prev.map(d => d.id === editingDriverId ? { ...d, ...editFormData } : d));
      setShowEditDriverForm(false);
      setEditingDriverId(null);
      setError(null);
    } catch (err) {
      console.error('Error updating driver:', err);
      setError('فشل تحديث بيانات السائق. حاول مرة أخرى.');
    }
  };

  // Delete driver
  const handleDeleteDriver = async (id: string) => {
    try {
      await driverAPI.delete(id);
      setDrivers(prev => prev.filter(d => d.id !== id));
      setOpenActionMenuId(null);
      setError(null);
    } catch (err) {
      console.error('Error deleting driver:', err);
      setError('فشل حذف السائق. حاول مرة أخرى.');
    }
  };

  // Filter the drivers based on search term and filters
  const filteredDrivers = drivers.filter(driver => {
    const matchesSearch = 
      driver.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      driver.license_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (driver.email && driver.email.toLowerCase().includes(searchTerm.toLowerCase()));
      
    const matchesStatus = filterStatus ? driver.status === filterStatus : true;
    const matchesDepartment = filterDepartment ? driver.department_id === filterDepartment : true;
    
    return matchesSearch && matchesStatus && matchesDepartment;
  });

  // Get department name from ID
  const getDepartmentName = (departmentId: string) => {
    if (!departmentId) return 'غير محدد';
    const department = departments.find(dept => dept.id === departmentId);
    return department ? department.name : 'غير معروف';
  };

  // Format date to a more readable format
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  };

  // Check if license is expiring soon (within 30 days)
  const isLicenseExpiringSoon = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 30 && diffDays > 0;
  };

  // Render status badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <Check className="w-3 h-3 mr-1 text-white" />
            نشط
          </span>
        );
      case 'on-leave':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <Clock className="w-3 h-3 mr-1 text-white" />
            في إجازة
          </span>
        );
      case 'inactive':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#333333] text-gray-200 dark:bg-[#2a2a2a] dark:text-white">
            <X className="w-3 h-3 mr-1 text-white" />
            غير نشط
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
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">السائقين</h1>
        <button 
          className="btn bg-[#101010] text-white hover:bg-[#252525] inline-flex items-center dark:bg-[#101010] dark:hover:bg-[#252525]"
          data-guide="add-driver-button"
          onClick={() => setShowAddDriverForm(true)}
        >
          <Plus className="w-4 h-4 ml-2 text-white" />
          إضافة سائق
        </button>
      </div>

      {error && (
        <div className="rounded-md p-3 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300">{error}</div>
      )}

      {/* Add Driver Form Modal */}
      {showAddDriverForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowAddDriverForm(false)}
          >
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 dark:bg-[#0f0f0f] opacity-75"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            <div 
              className="inline-block align-bottom card-bg rounded-lg text-right overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full p-6 dark:bg-[#101010]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <button
                  onClick={() => setShowAddDriverForm(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">إضافة سائق جديد</h3>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                {/* Personal Information */}
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    id="name"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="الاسم الكامل"
                    required
                    value={formData.name}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      البريد الإلكتروني (اختياري)
                    </label>
                    <input
                      type="email"
                      id="email"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="example@domain.com"
                      value={formData.email}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Contact Number */}
                  <div>
                    <label htmlFor="contactNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      رقم الهاتف
                    </label>
                    <input
                      type="tel"
                      id="contactNumber"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="+9715xxxxxxxx"
                      required
                      value={formData.contactNumber}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* License Number */}
                  <div>
                    <label htmlFor="licenseNumber" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      درجة الرخصة
                    </label>
                    <input
                      type="text"
                      id="licenseNumber"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: DL123456"
                      required
                      value={formData.licenseNumber}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* License Expiry */}
                  <div>
                    <label htmlFor="licenseExpiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ انتهاء الرخصة
                    </label>
                    <input
                      type="date"
                      id="licenseExpiry"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      required
                      value={formData.licenseExpiry}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Hire Date */}
                  <div>
                    <label htmlFor="hireDate" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ التعيين
                    </label>
                    <input
                      type="date"
                      id="hireDate"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={formData.hireDate}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الحالة
                    </label>
                    <select
                      id="status"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={formData.status}
                      onChange={handleInputChange}
                    >
                      <option value="active">نشط</option>
                      <option value="on-leave">في إجازة</option>
                      <option value="inactive">غير نشط</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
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

                  {/* Assigned Vehicle */}
                  <div>
                    <label htmlFor="assignedVehicleId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      المركبة المعينة
                    </label>
                    <select
                      id="assignedVehicleId"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.assignedVehicleId}
                      onChange={handleInputChange}
                    >
                      <option value="">بدون مركبة معينة</option>
                      {vehicles.filter(v => !v.assigned_driver_id || v.assigned_driver_id === '' || v.assigned_driver_id === null).map(vehicle => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.plate_number} - {vehicle.model}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-2">معلومات الاتصال في حالات الطوارئ</h4>
                  
                  <div>
                    <label htmlFor="emergencyContact.name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الاسم
                    </label>
                    <input
                      type="text"
                      id="emergencyContact.name"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="اسم جهة الاتصال في الطوارئ"
                      value={formData.emergencyContact.name}
                      onChange={handleInputChange}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-3">
                    <div>
                      <label htmlFor="emergencyContact.relationship" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        صلة القرابة
                      </label>
                      <input
                        type="text"
                        id="emergencyContact.relationship"
                        className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                        placeholder="مثال: أخ، أخت، زوجة"
                        value={formData.emergencyContact.relationship}
                        onChange={handleInputChange}
                      />
                    </div>

                    <div>
                      <label htmlFor="emergencyContact.phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        رقم الهاتف
                      </label>
                      <input
                        type="tel"
                        id="emergencyContact.phone"
                        className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                        placeholder="+9715xxxxxxxx"
                        value={formData.emergencyContact.phone}
                        onChange={handleInputChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] mr-2 dark:bg-[#101010] dark:hover:bg-[#252525]"
                    onClick={() => setShowAddDriverForm(false)}
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#101010] dark:hover:bg-[#252525]"
                  >
                    إضافة السائق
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
              placeholder="البحث عن سائقين..."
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
                <Filter className="h-5 w-5 text-gray-400 dark:text-white mr-2" />
                <span>{filterStatus ? `الحالة: ${filterStatus === 'active' ? 'نشط' : filterStatus === 'on-leave' ? 'في إجازة' : 'غير نشط'}` : 'تصفية حسب الحالة'}</span>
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
                    setFilterStatus('active');
                    setShowStatusDropdown(false);
                  }}
                >
                  نشط
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('on-leave');
                    setShowStatusDropdown(false);
                  }}
                >
                  في إجازة
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('inactive');
                    setShowStatusDropdown(false);
                  }}
                >
                  غير نشط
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
                <Filter className="h-5 w-5 text-gray-400 dark:text-white mr-2" />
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

      {/* Driver List */}
      <div className="card-bg rounded-lg shadow border-0 dark:border-0">
        <div className="table-container">
          <table className="table dark:border-0">
            <thead className="bg-[#f8efe2] border-0">
              <tr className="border-0 dark:border-0">
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  السائق
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  درجة الرخصة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  تاريخ الانتهاء
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  الحالة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  الفرع
                </th>
                {/* <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  التقييم
                </th> */}
                <th scope="col" className="relative px-6 py-3">
                  <span className="sr-only">إجراءات</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-0 divide-transparent dark:divide-transparent">
              {filteredDrivers.map((driver) => (
                <tr key={driver.id} className="hover:bg-[#f7ede0] border-0">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0 h-12 w-12 bg-[#f3eadf] rounded-md flex items-center justify-center">
                        <User className="h-7 w-7 text-[#6e5f4f]" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[#43382d]">
                          {driver.name}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {driver.email || 'لا يوجد بريد إلكتروني'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {driver.license_number}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    <span className={isLicenseExpiringSoon(driver.license_expiry) ? 'text-amber-600 dark:text-amber-400' : ''}>
                      {formatDate(driver.license_expiry)}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {renderStatusBadge(driver.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {getDepartmentName(driver.department_id)}
                  </td>
                  {/* <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {driver.rating} / 5.0
                  </td> */}
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-start relative" onClick={(e) => e.stopPropagation()}>
                      <button 
                        className="text-gray-400 hover:text-gray-500 dark:hover:text-white"
                        onClick={() => setOpenActionMenuId(openActionMenuId === driver.id ? null : driver.id)}
                      >
                        <MoreHorizontal className="h-5 w-5 dark:text-white" />
                      </button>
                      {openActionMenuId === driver.id && (
                        <div className="absolute right-0 mt-2 w-32 card-bg rounded-md shadow-lg z-10">
                          <button 
                            className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                            onClick={() => openEditModal(driver)}
                          >
                            تعديل
                          </button>
                          <button 
                            className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                            onClick={() => handleDeleteDriver(driver.id)}
                          >
                            حذف
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        
        {/* Empty State */}
        {filteredDrivers.length === 0 && (
          <div className="px-6 py-12 text-center">
            <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على سائقين</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              حاول تعديل معايير البحث أو التصفية.
            </p>
          </div>
        )}
      </div>
      {/* Edit Driver Form Modal */}
      {showEditDriverForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowEditDriverForm(false)}
          >
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 dark:bg-[#0f0f0f] opacity-75"></div>
            </div>

            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

            <div 
              className="inline-block align-bottom card-bg rounded-lg text-right overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full p-6 dark:bg-[#101010]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <button
                  onClick={() => setShowEditDriverForm(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">تعديل السائق</h3>
              </div>

              <form className="space-y-4" onSubmit={handleEditSubmit}>
                {/* Personal Information */}
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    الاسم الكامل
                  </label>
                  <input
                    type="text"
                    id="name"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    placeholder="الاسم الكامل"
                    required
                    value={editFormData.name}
                    onChange={handleEditInputChange}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Email */}
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      البريد الإلكتروني (اختياري)
                    </label>
                    <input
                      type="email"
                      id="email"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="example@domain.com"
                      value={editFormData.email}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* Contact Number */}
                  <div>
                    <label htmlFor="contact_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      رقم الهاتف
                    </label>
                    <input
                      type="tel"
                      id="contact_number"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="+9715xxxxxxxx"
                      required
                      value={editFormData.contact_number}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* License Number */}
                  <div>
                    <label htmlFor="license_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      درجة الرخصة
                    </label>
                    <input
                      type="text"
                      id="license_number"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: DL123456"
                      required
                      value={editFormData.license_number}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* License Expiry */}
                  <div>
                    <label htmlFor="license_expiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ انتهاء الرخصة
                    </label>
                    <input
                      type="date"
                      id="license_expiry"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      required
                      value={editFormData.license_expiry}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Hire Date */}
                  <div>
                    <label htmlFor="hire_date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ التعيين
                    </label>
                    <input
                      type="date"
                      id="hire_date"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={editFormData.hire_date}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* Status */}
                  <div>
                    <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الحالة
                    </label>
                    <select
                      id="status"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={editFormData.status}
                      onChange={handleEditInputChange}
                    >
                      <option value="active">نشط</option>
                      <option value="on-leave">في إجازة</option>
                      <option value="inactive">غير نشط</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Department */}
                  <div>
                    <label htmlFor="department_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الفرع
                    </label>
                    <select
                      id="department_id"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={editFormData.department_id}
                      onChange={handleEditInputChange}
                    >
                      <option value="">اختر الفرع</option>
                      {departments.map(department => (
                        <option key={department.id} value={department.id}>
                          {department.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Assigned Vehicle */}
                  <div>
                    <label htmlFor="assigned_vehicle_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      المركبة المعينة
                    </label>
                    <select
                      id="assigned_vehicle_id"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={editFormData.assigned_vehicle_id}
                      onChange={handleEditInputChange}
                    >
                      <option value="">بدون مركبة معينة</option>
                      {vehicles.filter(vehicle => 
                        !vehicle.assigned_driver_id || 
                        vehicle.assigned_driver_id === '' || 
                        vehicle.assigned_driver_id === null ||
                        vehicle.assigned_driver_id === editingDriverId
                      ).map(vehicle => (
                        <option key={vehicle.id} value={vehicle.id}>
                          {vehicle.plate_number} - {vehicle.model}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Emergency Contact */}
                <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
                  <h4 className="font-medium text-gray-900 dark:text-white mb-2">معلومات الاتصال في حالات الطوارئ</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="emergency_contact_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        الاسم
                      </label>
                      <input
                        type="text"
                        id="emergency_contact_name"
                        className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                        placeholder="اسم جهة الاتصال في الطوارئ"
                        value={editFormData.emergency_contact_name}
                        onChange={handleEditInputChange}
                      />
                    </div>
                    <div>
                      <label htmlFor="emergency_contact_relationship" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        صلة القرابة
                      </label>
                      <input
                        type="text"
                        id="emergency_contact_relationship"
                        className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                        placeholder="مثال: أخ، أخت، زوجة"
                        value={editFormData.emergency_contact_relationship}
                        onChange={handleEditInputChange}
                      />
                    </div>
                    <div>
                      <label htmlFor="emergency_contact_phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        رقم الهاتف
                      </label>
                      <input
                        type="tel"
                        id="emergency_contact_phone"
                        className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                        placeholder="+9715xxxxxxxx"
                        value={editFormData.emergency_contact_phone}
                        onChange={handleEditInputChange}
                      />
                    </div>
                  </div>
                </div>

                {/* Rating & Violations */}
                <div className="grid grid-cols-2 gap-4">
                  {/* <div>
                    <label htmlFor="rating" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      التقييم
                    </label>
                    <input
                      type="number"
                      id="rating"
                      min="0"
                      max="5"
                      step="0.1"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={editFormData.rating}
                      onChange={handleEditInputChange}
                    />
                  </div> */}
                  <div>
                    <label htmlFor="violations" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      المخالفات
                    </label>
                    <input
                      type="number"
                      id="violations"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={editFormData.violations}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] mr-2 dark:bg-[#101010] dark:hover:bg-[#252525]"
                    onClick={() => setShowEditDriverForm(false)}
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#101010] dark:hover:bg-[#252525]"
                  >
                    حفظ التعديلات
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DriverList;