import React, { useState, useEffect } from 'react';
import { Plus, Search, Filter, ChevronDown, Car, MoreHorizontal, Check, X, AlertTriangle } from 'lucide-react';
import { vehicleAPI, driverAPI, branchAPI } from '../../services/api';

const VehicleList: React.FC = () => {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string | null>(null);
  const [filterDepartment, setFilterDepartment] = useState<string | null>(null);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [showDepartmentDropdown, setShowDepartmentDropdown] = useState(false);
  const [showAddVehicleForm, setShowAddVehicleForm] = useState(false);
  const [showEditVehicleForm, setShowEditVehicleForm] = useState(false);
  const [editingVehicleId, setEditingVehicleId] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    plate_number: '',
    type: '',
    model: '',
    year: new Date().getFullYear(),
    color: '',
    vin: '',
    status: 'active',
    fuel_type: 'gasoline',
    current_mileage: 0,
    assigned_driver_id: '',
    last_service_date: '',
    next_service_due: '',
    registration_expiry: '',
    insurance_expiry: '',
    department_id: ''
  });
  const [editFormData, setEditFormData] = useState({
    plate_number: '',
    type: '',
    model: '',
    year: new Date().getFullYear(),
    color: '',
    vin: '',
    status: 'active',
    fuel_type: 'gasoline',
    current_mileage: 0,
    assigned_driver_id: '',
    last_service_date: '',
    next_service_due: '',
    registration_expiry: '',
    insurance_expiry: '',
    department_id: ''
  });

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const [vehiclesData, driversData, departmentsDataRaw] = await Promise.all([
          vehicleAPI.getAll(),
          driverAPI.getAll(),
          branchAPI.getAll()
        ]);
        setVehicles(vehiclesData);
        setDrivers(driversData);
        const departmentsArray = Array.isArray(departmentsDataRaw)
          ? departmentsDataRaw
          : departmentsDataRaw
            ? [departmentsDataRaw]
            : [];
        const departmentsData = departmentsArray.map((b: any) => ({ id: String(b.BranchID), name: b.BranchName }));
        setDepartments(departmentsData);
        setError(null);
      } catch (error) {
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
    setFormData({
      ...formData,
      [id]: value
    });
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Submit to API
      await vehicleAPI.create(formData);
      
      // Refresh the vehicle list
      const updatedVehicles = await vehicleAPI.getAll();
      setVehicles(updatedVehicles);
      
      // Close the modal and reset form
      setShowAddVehicleForm(false);
      resetForm();
    } catch (error) {
      console.error('Error creating vehicle:', error);
      setError('Failed to create vehicle. Please try again.');
    }
  };

  // Edit form input change
  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setEditFormData({
      ...editFormData,
      [id]: id === 'current_mileage' || id === 'year' ? Number(value) : value,
    });
  };

  // Open Edit modal with selected vehicle
  const openEditModal = (vehicle: any) => {
    setEditingVehicleId(vehicle.id);
    setEditFormData({
      plate_number: vehicle.plate_number || '',
      type: vehicle.type || '',
      model: vehicle.model || '',
      year: vehicle.year || new Date().getFullYear(),
      color: vehicle.color || '',
      vin: vehicle.vin || '',
      status: vehicle.status || 'active',
      fuel_type: vehicle.fuel_type || 'gasoline',
      current_mileage: vehicle.current_mileage || 0,
      assigned_driver_id: vehicle.assigned_driver_id || '',
      last_service_date: vehicle.last_service_date || '',
      next_service_due: vehicle.next_service_due || '',
      registration_expiry: vehicle.registration_expiry || '',
      insurance_expiry: vehicle.insurance_expiry || '',
      department_id: vehicle.department_id || ''
    });
    setShowEditVehicleForm(true);
    setOpenActionMenuId(null);
  };

  // Submit edit form
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVehicleId) return;
    try {
      await vehicleAPI.update(editingVehicleId, editFormData);
      setVehicles(prev => prev.map(v => v.id === editingVehicleId ? { ...v, ...editFormData } : v));
      setShowEditVehicleForm(false);
      setEditingVehicleId(null);
    } catch (error) {
      console.error('Error updating vehicle:', error);
      setError('Failed to update vehicle. Please try again.');
    }
  };

  // Delete vehicle
  const handleDeleteVehicle = async (id: string) => {
    try {
      await vehicleAPI.delete(id);
      setVehicles(prev => prev.filter(v => v.id !== id));
      setOpenActionMenuId(null);
    } catch (error) {
      console.error('Error deleting vehicle:', error);
      setError('Failed to delete vehicle. Please try again.');
    }
  };

  // Reset form fields
  const resetForm = () => {
    setFormData({
      plate_number: '',
      type: '',
      model: '',
      year: new Date().getFullYear(),
      color: '',
      vin: '',
      status: 'active',
      fuel_type: 'gasoline',
      current_mileage: 0,
      assigned_driver_id: '',
      last_service_date: '',
      next_service_due: '',
      registration_expiry: '',
      insurance_expiry: '',
      department_id: ''
    });
  };

  // Filter the vehicles based on search term and filters
  const filteredVehicles = vehicles.filter(vehicle => {
    const plateNumber = vehicle.plate_number;
    const model = vehicle.model;
    const type = vehicle.type;
    const status = vehicle.status;
    const departmentId = vehicle.department_id;
    
    const matchesSearch = 
      plateNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      type.toLowerCase().includes(searchTerm.toLowerCase());
      
    const matchesStatus = filterStatus ? status === filterStatus : true;
    const matchesType = filterType ? type === filterType : true;
    const matchesDepartment = filterDepartment ? departmentId === filterDepartment : true;
    
    return matchesSearch && matchesStatus && matchesType && matchesDepartment;
  });

  // Get department name from ID
  const getDepartmentName = (departmentId: string) => {
    const department = departments.find(dept => dept.id === departmentId);
    return department ? department.name : 'غير معروف';
  };

  // Get assigned driver name
  const getDriverName = (driverId: string | null) => {
    if (!driverId) return 'غير مُعين';
    const driver = drivers.find(driver => driver.id === driverId);
    return driver ? driver.name : 'غير معروف';
  };

  // Render status badge
  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
            <Check className="w-3 h-3 mr-1" />
            نشط
          </span>
        );
      case 'maintenance':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
            <AlertTriangle className="w-3 h-3 mr-1" />
            صيانة
          </span>
        );
      case 'inactive':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
            <X className="w-3 h-3 mr-1" />
            غير نشط
          </span>
        );
      default:
        return <span>{status}</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">المركبات</h1>
        <button 
          className="btn bg-[#101010] text-white hover:bg-[#252525] inline-flex items-center dark:bg-[#101010] dark:hover:bg-[#252525]"
          data-guide="add-vehicle-button"
          onClick={() => setShowAddVehicleForm(true)}
        >
          <Plus className="w-4 h-4 ml-2 text-white" />
          إضافة مركبة
        </button>
      </div>

      {error && (
        <div className="rounded-md p-3 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300">
          {error}
        </div>
      )}
      {loading && (
        <div className="rounded-md p-3 bg-gray-50 text-gray-700 dark:bg-[#1a1a1a] dark:text-gray-300">
          جارِ التحميل...
        </div>
      )}

      {/* Add Vehicle Form Modal */}
      {showAddVehicleForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowAddVehicleForm(false)}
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
                  onClick={() => setShowAddVehicleForm(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">إضافة مركبة جديدة</h3>
              </div>

              <form className="space-y-4" onSubmit={handleSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  {/* Plate Number */}
                  <div>
                    <label htmlFor="plate_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      رقم اللوحة
                    </label>
                    <input
                      type="text"
                      id="plate_number"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: AB-1234"
                      required
                      value={formData.plate_number}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* VIN */}
                  <div>
                    <label htmlFor="vin" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الشاسية
                    </label>
                    <input
                      type="text"
                      id="vin"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: JT2BF12K1W0123456"
                      value={formData.vin}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Model */}
                  <div>
                    <label htmlFor="model" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الطراز
                    </label>
                    <input
                      type="text"
                      id="model"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: Toyota Camry"
                      required
                      value={formData.model}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Type */}
                  <div>
                    <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      النوع
                    </label>
                    <select
                      id="type"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={formData.type}
                      onChange={handleInputChange}
                    >
                      <option value="">اختر النوع</option>
                      <option value="sedan">سيدان</option>
                      <option value="SUV">دفع رباعي</option>
                      <option value="bus">حافلة</option>
                      <option value="truck">شاحنة</option>
                      <option value="van">شاحنة صغيرة</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Year */}
                  <div>
                    <label htmlFor="year" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      سنة الصنع
                    </label>
                    <input
                      type="number"
                      id="year"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      min="2000"
                      max={new Date().getFullYear() + 1}
                      required
                      value={formData.year}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Color */}
                  <div>
                    <label htmlFor="color" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      اللون
                    </label>
                    <input
                      type="text"
                      id="color"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: أبيض"
                      required
                      value={formData.color}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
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
                      <option value="maintenance">صيانة</option>
                      <option value="inactive">غير نشط</option>
                    </select>
                  </div>

                  {/* Fuel Type */}
                  <div>
                    <label htmlFor="fuel_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      نوع الوقود
                    </label>
                    <select
                      id="fuel_type"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={formData.fuel_type}
                      onChange={handleInputChange}
                    >
                      <option value="gasoline">بنزين</option>
                      <option value="diesel">ديزل</option>
                      <option value="electric">كهربائي</option>
                      <option value="hybrid">هجين</option>
                    </select>
                  </div>
                </div>

                {/* Current Mileage */}
                <div>
                  <label htmlFor="current_mileage" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    المسافة المقطوعة (كم)
                  </label>
                  <input
                    type="number"
                    id="current_mileage"
                    min="0"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={formData.current_mileage}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Assigned Driver */}
                <div>
                  <label htmlFor="assigned_driver_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    السائق المعين
                  </label>
                  <select
                    id="assigned_driver_id"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={formData.assigned_driver_id}
                    onChange={handleInputChange}
                  >
                    <option value="">بدون سائق معين</option>
                    {drivers.map(driver => (
                      <option key={driver.id} value={driver.id}>
                        {driver.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Department */}
                <div>
                  <label htmlFor="department_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    الفرع
                  </label>
                  <select
                    id="department_id"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    required
                    value={formData.department_id}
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

                <div className="grid grid-cols-2 gap-4">
                  {/* Last Service Date */}
                  <div>
                    <label htmlFor="last_service_date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ آخر صيانة
                    </label>
                    <input
                      type="date"
                      id="last_service_date"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={formData.last_service_date}
                      onChange={handleInputChange}
                    />
                  </div>

                  {/* Next Service Due */}
                  <div>
                    <label htmlFor="next_service_due" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      موعد الصيانة القادمة
                    </label>
                    <input
                      type="date"
                      id="next_service_due"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={formData.next_service_due}
                      onChange={handleInputChange}
                    />
                  </div>
                </div>

                {/* Registration Expiry */}
                <div>
                  <label htmlFor="registration_expiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    تاريخ انتهاء التسجيل
                  </label>
                  <input
                    type="date"
                    id="registration_expiry"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                    value={formData.registration_expiry}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Insurance Expiry */}
                <div>
                  <label htmlFor="insurance_expiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    تاريخ انتهاء التأمين
                  </label>
                  <input
                    type="date"
                    id="insurance_expiry"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                    value={formData.insurance_expiry}
                    onChange={handleInputChange}
                  />
                </div>

                {/* Submit Button */}
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] mr-2 dark:bg-[#101010] dark:hover:bg-[#252525]"
                    onClick={() => setShowAddVehicleForm(false)}
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#101010] dark:hover:bg-[#252525]"
                  >
                    إضافة المركبة
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Vehicle Form Modal */}
      {showEditVehicleForm && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowEditVehicleForm(false)}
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
                  onClick={() => setShowEditVehicleForm(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">تعديل المركبة</h3>
              </div>

              <form className="space-y-4" onSubmit={handleEditSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  {/* Plate Number */}
                  <div>
                    <label htmlFor="plate_number" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      رقم اللوحة
                    </label>
                    <input
                      type="text"
                      id="plate_number"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: AB-1234"
                      required
                      value={editFormData.plate_number}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* VIN */}
                  <div>
                    <label htmlFor="vin" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الشاسية
                    </label>
                    <input
                      type="text"
                      id="vin"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: JT2BF12K1W0123456"
                      value={editFormData.vin}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Model */}
                  <div>
                    <label htmlFor="model" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الطراز
                    </label>
                    <input
                      type="text"
                      id="model"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: Toyota Camry"
                      required
                      value={editFormData.model}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* Type */}
                  <div>
                    <label htmlFor="type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      النوع
                    </label>
                    <select
                      id="type"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={editFormData.type}
                      onChange={handleEditInputChange}
                    >
                      <option value="">اختر النوع</option>
                      <option value="sedan">سيدان</option>
                      <option value="SUV">دفع رباعي</option>
                      <option value="bus">حافلة</option>
                      <option value="truck">شاحنة</option>
                      <option value="van">شاحنة صغيرة</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Year */}
                  <div>
                    <label htmlFor="year" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      سنة الصنع
                    </label>
                    <input
                      type="number"
                      id="year"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      min="2000"
                      max={new Date().getFullYear() + 1}
                      required
                      value={editFormData.year}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* Color */}
                  <div>
                    <label htmlFor="color" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      اللون
                    </label>
                    <input
                      type="text"
                      id="color"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: أبيض"
                      required
                      value={editFormData.color}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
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
                      <option value="maintenance">صيانة</option>
                      <option value="inactive">غير نشط</option>
                    </select>
                  </div>

                  {/* Fuel Type */}
                  <div>
                    <label htmlFor="fuel_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      نوع الوقود
                    </label>
                    <select
                      id="fuel_type"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      required
                      value={editFormData.fuel_type}
                      onChange={handleEditInputChange}
                    >
                      <option value="gasoline">بنزين</option>
                      <option value="diesel">ديزل</option>
                      <option value="electric">كهربائي</option>
                      <option value="hybrid">هجين</option>
                    </select>
                  </div>
                </div>

                {/* Current Mileage */}
                <div>
                  <label htmlFor="current_mileage" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    المسافة المقطوعة (كم)
                  </label>
                  <input
                    type="number"
                    id="current_mileage"
                    min="0"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={editFormData.current_mileage}
                    onChange={handleEditInputChange}
                  />
                </div>

                {/* Assigned Driver */}
                <div>
                  <label htmlFor="assigned_driver_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    السائق المعين
                  </label>
                  <select
                    id="assigned_driver_id"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={editFormData.assigned_driver_id}
                    onChange={handleEditInputChange}
                  >
                    <option value="">بدون سائق معين</option>
                    {drivers.map(driver => (
                      <option key={driver.id} value={driver.id}>
                        {driver.name}
                      </option>
                    ))}
                  </select>
                </div>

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

                <div className="grid grid-cols-2 gap-4">
                  {/* Last Service Date */}
                  <div>
                    <label htmlFor="last_service_date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      تاريخ آخر صيانة
                    </label>
                    <input
                      type="date"
                      id="last_service_date"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={editFormData.last_service_date}
                      onChange={handleEditInputChange}
                    />
                  </div>

                  {/* Next Service Due */}
                  <div>
                    <label htmlFor="next_service_due" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      موعد الصيانة القادمة
                    </label>
                    <input
                      type="date"
                      id="next_service_due"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                      value={editFormData.next_service_due}
                      onChange={handleEditInputChange}
                    />
                  </div>
                </div>

                {/* Registration Expiry */}
                <div>
                  <label htmlFor="registration_expiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    تاريخ انتهاء التسجيل
                  </label>
                  <input
                    type="date"
                    id="registration_expiry"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                    value={editFormData.registration_expiry}
                    onChange={handleEditInputChange}
                  />
                </div>

                {/* Insurance Expiry */}
                <div>
                  <label htmlFor="insurance_expiry" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    تاريخ انتهاء التأمين
                  </label>
                  <input
                    type="date"
                    id="insurance_expiry"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white date-input"
                    value={editFormData.insurance_expiry}
                    onChange={handleEditInputChange}
                  />
                </div>

                {/* Submit Button */}
                <div className="flex justify-end mt-4">
                  <button
                    type="button"
                    className="btn bg-[#101010] text-white hover:bg-[#252525] mr-2 dark:bg-[#101010] dark:hover:bg-[#252525]"
                    onClick={() => setShowEditVehicleForm(false)}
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
              placeholder="البحث عن مركبات..."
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
                setShowDepartmentDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 mr-2" />
                <span>{filterStatus ? `الحالة: ${filterStatus === 'active' ? 'نشط' : filterStatus === 'maintenance' ? 'صيانة' : 'غير نشط'}` : 'تصفية حسب الحالة'}</span>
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
                    setFilterStatus('active');
                    setShowStatusDropdown(false);
                  }}
                >
                  نشط
                </button>
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterStatus('maintenance');
                    setShowStatusDropdown(false);
                  }}
                >
                  صيانة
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

          {/* Type Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowTypeDropdown(!showTypeDropdown);
                setShowStatusDropdown(false);
                setShowDepartmentDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 mr-2" />
                <span>{filterType ? `النوع: ${filterType}` : 'تصفية حسب النوع'}</span>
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
                {['sedan', 'SUV', 'bus', 'truck', 'van'].map((type) => (
                  <button
                    key={type}
                    className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                    onClick={() => {
                      setFilterType(type);
                      setShowTypeDropdown(false);
                    }}
                  >
                    {type === 'sedan' ? 'سيدان' : 
                      type === 'SUV' ? 'دفع رباعي' : 
                      type === 'bus' ? 'حافلة' : 
                      type === 'truck' ? 'شاحنة' : 'شاحنة صغيرة'}
                  </button>
                ))}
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
                setShowTypeDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Filter className="h-5 w-5 text-gray-400 mr-2" />
                <span>
                  {filterDepartment 
                    ? `الفرع: ${getDepartmentName(filterDepartment)}` 
                    : 'تصفية حسب الفرع'}
                </span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400" />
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

      {/* Vehicle List */}
      <div className="card-bg rounded-lg shadow border-0 dark:border-0">
        <div className="table-container">
          <table className="table dark:border-0">
            <thead className="bg-[#f8efe2] border-0">
              <tr className="border-0 dark:border-0">
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  المركبة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  النوع
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  الحالة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  الفرع
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  السائق المعين
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[#5f5142] uppercase tracking-wider">
                  المسافة المقطوعة
                </th>
                <th scope="col" className="relative px-6 py-3">
                  <span className="sr-only">إجراءات</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y-0 divide-transparent dark:divide-transparent">
              {filteredVehicles.map((vehicle) => (
                <tr key={vehicle.id} className="hover:bg-[#f7ede0] border-0">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-4">
                      <div className="flex-shrink-0 h-12 w-12 bg-[#f3eadf] rounded-md flex items-center justify-center">
                        <Car className="h-7 w-7 text-[#6e5f4f]" />
                      </div>
                      <div>
                        <div className="text-sm font-medium text-[#43382d]">
                          {vehicle.plate_number}
                        </div>
                        <div className="text-sm text-[#7b6a56]">
                          {vehicle.model} ({vehicle.year})
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {vehicle.type.charAt(0).toUpperCase() + vehicle.type.slice(1)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {renderStatusBadge(vehicle.status)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {getDepartmentName(vehicle.department_id)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {getDriverName(vehicle.assigned_driver_id)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#7b6a56]">
                    {vehicle.current_mileage.toLocaleString()} كم
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-left text-sm font-medium">
                    <div className="flex items-center justify-end relative" onClick={(e) => e.stopPropagation()}>
                      <button 
                        className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300"
                        onClick={() => setOpenActionMenuId(openActionMenuId === vehicle.id ? null : vehicle.id)}
                      >
                        <MoreHorizontal className="h-5 w-5" />
                      </button>
                      {openActionMenuId === vehicle.id && (
                        <div className="absolute left-0 mt-2 w-32 card-bg rounded-md shadow-lg z-10">
                          <button 
                            className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                            onClick={() => openEditModal(vehicle)}
                          >
                            تعديل
                          </button>
                          <button 
                            className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                            onClick={() => handleDeleteVehicle(vehicle.id)}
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
        {filteredVehicles.length === 0 && (
          <div className="px-6 py-12 text-center">
            <Car className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على مركبات</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              حاول تعديل معايير البحث أو التصفية.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default VehicleList;