import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Filter, ChevronDown, Car, MoreHorizontal, Droplet } from 'lucide-react';
import { fuelAPI, vehicleAPI, driverAPI } from '../../services/api';

const FuelList: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterVehicle, setFilterVehicle] = useState<string | null>(null);
  const [filterFuelType, setFilterFuelType] = useState<string | null>(null);
  const [showVehicleDropdown, setShowVehicleDropdown] = useState(false);
  const [showFuelTypeDropdown, setShowFuelTypeDropdown] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [fuelRecords, setFuelRecords] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openActionMenuId, setOpenActionMenuId] = useState<string | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState({
    vehicle_id: '',
    driver_id: '',
    date: new Date().toISOString().split('T')[0],
    fuel_amount: 0,
    fuel_type: '',
    cost: 0,
    odometer: 0,
    remaining_liters: 0,
    remaining_egp: 0
  });
  const [formData, setFormData] = useState({
    vehicleId: '',
    driverId: '',
    date: new Date().toISOString().split('T')[0],
    fuelAmount: '',
    fuelType: '',
    cost: '',
    odometer: '',
    remainingLiters: '',
    remainingEgp: ''
  });

  // Add custom styling for date inputs
  useEffect(() => {
    // Add a style tag to the document head
    const style = document.createElement('style');
    style.innerHTML = `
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
        const [fuelData, vehiclesData, driversData] = await Promise.all([
          fuelAPI.getAll(),
          vehicleAPI.getAll(),
          driverAPI.getAll()
        ]);
        setFuelRecords(fuelData);
        setVehicles(vehiclesData);
        setDrivers(driversData);
      } catch (error) {
        console.error('Error fetching fuel data:', error);
        setError('فشل تحميل البيانات');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    const handler = () => setOpenActionMenuId(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  // Handle input changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setFormData({
      ...formData,
      [id]: value
    });
  };

  const handleEditInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { id, value } = e.target;
    setEditFormData(prev => ({
      ...prev,
      [id]: ['fuel_amount','cost','odometer','remaining_liters','remaining_egp'].includes(id) ? Number(value) : value
    }));
  };

  const openEdit = (record: any) => {
    setEditingRecordId(record.id);
    setEditFormData({
      vehicle_id: record.vehicle_id || '',
      driver_id: record.driver_id || '',
      date: record.date ? record.date.split('T')[0] : new Date().toISOString().split('T')[0],
      fuel_amount: record.fuel_amount || 0,
      fuel_type: record.fuel_type || '',
      cost: record.cost || 0,
      odometer: record.odometer || 0,
      remaining_liters: record.remaining_liters || 0,
      remaining_egp: record.remaining_egp || 0
    });
    setShowEditModal(true);
    setOpenActionMenuId(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecordId) return;
    try {
      await fuelAPI.update(editingRecordId, editFormData);
      setFuelRecords(prev => prev.map(r => r.id === editingRecordId ? { ...r, ...editFormData } : r));
      setShowEditModal(false);
      setEditingRecordId(null);
    } catch (err) {
      console.error('Error updating fuel record:', err);
      setError('فشل تحديث سجل الوقود');
    }
  };

  const handleDeleteRecord = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف سجل الوقود؟')) return;
    try {
      await fuelAPI.delete(id);
      setFuelRecords(prev => prev.filter(r => r.id !== id));
      setOpenActionMenuId(null);
    } catch (err) {
      console.error('Error deleting fuel record:', err);
      setError('فشل حذف سجل الوقود');
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const newFuelRecord = {
        vehicle_id: formData.vehicleId,
        driver_id: formData.driverId,
        date: formData.date,
        fuel_amount: parseFloat(formData.fuelAmount),
        fuel_type: formData.fuelType,
        cost: parseFloat(formData.cost),
        odometer: parseInt(formData.odometer),
        remaining_liters: parseFloat(formData.remainingLiters),
        remaining_egp: parseFloat(formData.remainingEgp)
      };
      
      await fuelAPI.create(newFuelRecord);
      
      // Refresh fuel records
      const updatedRecords = await fuelAPI.getAll();
      setFuelRecords(updatedRecords);
      
      // Reset form and close modal
      setFormData({
        vehicleId: '',
        driverId: '',
        date: new Date().toISOString().split('T')[0],
        fuelAmount: '',
        fuelType: '',
        cost: '',
        odometer: '',
        remainingLiters: '',
        remainingEgp: ''
      });
      
      setShowAddModal(false);
      alert('تم إضافة سجل الوقود بنجاح');
    } catch (error) {
      console.error('Error creating fuel record:', error);
      alert('حدث خطأ في إضافة سجل الوقود');
    }
  };

  // Filter the fuel records based on search term and filters
  const filteredRecords = fuelRecords.filter(record => {
    const vehicle = vehicles.find(v => v.id === record.vehicle_id);
    const driver = drivers.find(d => d.id === record.driver_id);
    
    const matchesSearch = 
      (vehicle ? vehicle.plate_number.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (driver ? driver.name.toLowerCase().includes(searchTerm.toLowerCase()) : false) ||
      (record.fuel_type ? record.fuel_type.toLowerCase().includes(searchTerm.toLowerCase()) : false);
      
    const matchesVehicle = filterVehicle ? record.vehicle_id === filterVehicle : true;
    const matchesFuelType = filterFuelType ? record.fuel_type === filterFuelType : true;
    
    return matchesSearch && matchesVehicle && matchesFuelType;
  });

  // Get driver name
  const getDriverName = (driverId: string) => {
    const driver = drivers.find(driver => driver.id === driverId);
    return driver ? driver.name : 'غير معروف';
  };

  const fuelTypes = useMemo(() => {
    return Array.from(new Set(fuelRecords.map(record => record.fuel_type).filter(Boolean)));
  }, [fuelRecords]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  // Format date to a more readable format
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return `${amount.toLocaleString()} جنية مصرى`;
  };

  // Get fuel type in Arabic
  const getFuelTypeArabic = (fuelType: string) => {
    switch (fuelType) {
      case 'gasoline':
        return 'بنزين';
      case 'diesel':
        return 'ديزل';
      case 'electric':
        return 'كهربائي';
      case 'hybrid':
        return 'هجين';
      default:
        return fuelType;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">سجلات الوقود</h1>
        <button 
          className="btn bg-[#101010] text-white hover:bg-[#252525] inline-flex items-center dark:bg-[#101010] dark:hover:bg-[#252525]"
          onClick={() => setShowAddModal(true)}
        >
          <Plus className="w-4 h-4 ml-2 text-white" />
          إضافة سجل وقود
        </button>
      </div>

      {/* Edit Fuel Record Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div 
            className="flex items-center justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0"
            onClick={() => setShowEditModal(false)}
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
                  onClick={() => setShowEditModal(false)}
                  className="text-gray-400 hover:text-gray-500 focus:outline-none"
                >
                  <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">تعديل سجل الوقود</h3>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label htmlFor="vehicle_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">المركبة</label>
                  <select id="vehicle_id" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.vehicle_id} onChange={handleEditInputChange}>
                    {vehicles.map(v => <option key={v.id} value={v.id}>{v.plate_number} - {v.model}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="driver_id" className="block text-sm font-medium text-gray-700 dark:text-gray-300">السائق</label>
                  <select id="driver_id" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.driver_id} onChange={handleEditInputChange}>
                    {drivers.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">التاريخ</label>
                  <input id="date" type="date" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white" value={editFormData.date} onChange={handleEditInputChange} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="fuel_amount" className="block text-sm font-medium text-gray-700 dark:text-gray-300">الكمية (لتر)</label>
                    <input id="fuel_amount" type="number" step="0.1" min="0" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.fuel_amount} onChange={handleEditInputChange} />
                  </div>
                  <div>
                    <label htmlFor="fuel_type" className="block text-sm font-medium text-gray-700 dark:text-gray-300">نوع الوقود</label>
                    <input id="fuel_type" type="text" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.fuel_type} onChange={handleEditInputChange} required />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cost" className="block text-sm font-medium text-gray-700 dark:text-gray-300">التكلفة</label>
                    <input id="cost" type="number" step="0.1" min="0" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.cost} onChange={handleEditInputChange} />
                  </div>
                  <div>
                    <label htmlFor="odometer" className="block text-sm font-medium text-gray-700 dark:text-gray-300">العداد</label>
                    <input id="odometer" type="number" min="0" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.odometer} onChange={handleEditInputChange} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="remaining_liters" className="block text-sm font-medium text-gray-700 dark:text-gray-300">الرصيد المتبقي باللتر</label>
                    <input id="remaining_liters" type="number" step="0.1" min="0" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.remaining_liters} onChange={handleEditInputChange} required />
                  </div>
                  <div>
                    <label htmlFor="remaining_egp" className="block text-sm font-medium text-gray-700 dark:text-gray-300">الرصيد المتبقي بالجنيه</label>
                    <input id="remaining_egp" type="number" step="0.1" min="0" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={editFormData.remaining_egp} onChange={handleEditInputChange} required />
                  </div>
                </div>
                <div className="flex justify-end mt-4">
                  <button type="button" className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525] mr-2" onClick={() => setShowEditModal(false)}>إلغاء</button>
                  <button type="submit" className="btn bg-[#101010] text-white hover:bg-[#252525] dark:bg-[#1a1a1a] dark:hover:bg-[#252525]">حفظ التعديلات</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* Add Fuel Record Modal */}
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
              className="inline-block align-bottom card-bg rounded-lg text-right overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full p-6 dark:bg-[#101010]"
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
                  إضافة سجل وقود جديد
                </h3>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Vehicle Selection */}
                <div>
                  <label htmlFor="vehicleId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    المركبة *
                  </label>
                  <select
                    id="vehicleId"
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

                {/* Driver Selection */}
                <div>
                  <label htmlFor="driverId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    السائق *
                  </label>
                  <select
                    id="driverId"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                    value={formData.driverId}
                    onChange={handleInputChange}
                    required
                  >
                                          <option value="" disabled>اختر السائق</option>
                      {drivers.map(driver => (
                        <option key={driver.id} value={driver.id}>
                          {driver.name}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Date */}
                <div>
                  <label htmlFor="date" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    التاريخ *
                  </label>
                  <input
                    type="date"
                    id="date"
                    className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent dark:text-white"
                    value={formData.date}
                    onChange={handleInputChange}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Fuel Amount */}
                  <div>
                    <label htmlFor="fuelAmount" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      كمية الوقود (لتر) *
                    </label>
                    <input
                      type="number"
                      id="fuelAmount"
                      step="0.1"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.fuelAmount}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Fuel Type */}
                  <div>
                    <label htmlFor="fuelType" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      نوع الوقود *
                    </label>
                    <input
                      type="text"
                      id="fuelType"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      placeholder="مثال: بنزين 92"
                      value={formData.fuelType}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Cost */}
                  <div>
                    <label htmlFor="cost" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      التكلفة (جنية مصرى) *
                    </label>
                    <input
                      type="number"
                      id="cost"
                      step="0.1"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.cost}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  {/* Odometer */}
                  <div>
                    <label htmlFor="odometer" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      قراءة العداد (كم) *
                    </label>
                    <input
                      type="number"
                      id="odometer"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.odometer}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="remainingLiters" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الرصيد المتبقي باللتر *
                    </label>
                    <input
                      type="number"
                      id="remainingLiters"
                      step="0.1"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.remainingLiters}
                      onChange={handleInputChange}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="remainingEgp" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      الرصيد المتبقي بالجنيه *
                    </label>
                    <input
                      type="number"
                      id="remainingEgp"
                      step="0.1"
                      min="0"
                      className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent"
                      value={formData.remainingEgp}
                      onChange={handleInputChange}
                      required
                    />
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
                    حفظ سجل الوقود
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
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="input pl-10 dark:bg-[#1a1a1a] dark:border-transparent"
              placeholder="البحث في سجلات الوقود..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Vehicle Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowVehicleDropdown(!showVehicleDropdown);
                setShowFuelTypeDropdown(false);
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

          {/* Fuel Type Filter */}
          <div className="relative">
            <button
              type="button"
              className="input flex items-center justify-between w-full dark:bg-[#1a1a1a] dark:border-transparent"
              onClick={() => {
                setShowFuelTypeDropdown(!showFuelTypeDropdown);
                setShowVehicleDropdown(false);
              }}
            >
              <div className="flex items-center">
                <Droplet className="h-5 w-5 text-gray-400 ml-2" />
                <span>{filterFuelType ? `نوع الوقود: ${getFuelTypeArabic(filterFuelType)}` : 'تصفية حسب نوع الوقود'}</span>
              </div>
              <ChevronDown className="h-5 w-5 text-gray-400" />
            </button>
            {showFuelTypeDropdown && (
              <div className="absolute z-10 mt-1 w-full card-bg shadow-lg rounded-md py-1">
                <button
                  className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                  onClick={() => {
                    setFilterFuelType(null);
                    setShowFuelTypeDropdown(false);
                  }}
                >
                  جميع الأنواع
                </button>
                {fuelTypes.map(fuelType => (
                  <button
                    key={fuelType}
                    className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]"
                    onClick={() => {
                      setFilterFuelType(fuelType);
                      setShowFuelTypeDropdown(false);
                    }}
                  >
                    {getFuelTypeArabic(fuelType)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-md p-3 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300">{error}</div>
      )}

      {/* Fuel Records Table */}
      <div className="card-bg rounded-lg shadow border-0 dark:border-0">
        <div className="table-container">
          <table className="table dark:border-0">
            <thead className="bg-[#f8efe2] border-0">
              <tr className="border-0 dark:border-0">
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  المركبة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  السائق
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  التاريخ
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  الكمية / النوع
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  التكلفة
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  العداد
                </th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-400">
                  الرصيد المتبقي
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
                        {vehicles.find(v => v.id === record.vehicle_id)?.plate_number}
                      </div>
                      <div className="text-sm text-[#7b6a56]">
                        {vehicles.find(v => v.id === record.vehicle_id)?.model}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {getDriverName(record.driver_id)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {formatDate(record.date)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {record.fuel_amount.toFixed(1)} لتر
                      </div>
                      <div className="text-sm text-[#7b6a56]">
                        {getFuelTypeArabic(record.fuel_type)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {formatCurrency(record.cost)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {record.odometer.toLocaleString()} كم
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-[#43382d]">
                        {Number(record.remaining_liters || 0).toFixed(1)} لتر
                      </div>
                      <div className="text-sm text-[#7b6a56]">
                        {formatCurrency(record.remaining_egp || 0)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-start relative" onClick={(e) => e.stopPropagation()}>
                        <button className="text-gray-400 hover:text-gray-500 dark:hover:text-gray-300" onClick={() => setOpenActionMenuId(openActionMenuId === record.id ? null : record.id)}>
                          <MoreHorizontal className="h-5 w-5" />
                        </button>
                        {openActionMenuId === record.id && (
                          <div className="absolute right-0 mt-2 w-32 card-bg rounded-md shadow-lg z-10">
                            <button className="block w-full text-right px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]" onClick={() => openEdit(record)}>تعديل</button>
                            <button className="block w-full text-right px-4 py-2 text-sm text-red-600 hover:bg-gray-100 dark:hover:bg-[#2a2a2a]" onClick={() => handleDeleteRecord(record.id)}>حذف</button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <Droplet className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">لم يتم العثور على سجلات وقود</h3>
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
    </div>
  );
};

export default FuelList;
