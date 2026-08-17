import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, Droplet, Car, User, Gauge } from 'lucide-react';
import { fuelAPI } from '../../services/api';

const FuelDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [fuelRecord, setFuelRecord] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecord = async () => {
      if (!id) return;
      try {
        const data = await fuelAPI.getById(id);
        setFuelRecord(data);
      } catch (error) {
        console.error('Error fetching fuel record:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchRecord();
  }, [id]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('ar-AE', { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
  };

  const formatCurrency = (amount: number) => {
    return `${Number(amount || 0).toLocaleString()} جنية مصرى`;
  };

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <div className="text-lg">جاري التحميل...</div>
      </div>
    );
  }

  if (!fuelRecord) {
    return (
      <div className="p-6">
        <Link to="/سجلات-الوقود" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 flex items-center mb-6">
          <ArrowRight className="h-5 w-5 ml-2" />
          <span>العودة إلى سجلات الوقود</span>
        </Link>
        <div className="card-bg rounded-lg shadow p-6 text-center">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">سجل غير موجود</h2>
          <p className="text-gray-600 dark:text-gray-400">سجل الوقود المطلوب غير موجود أو تم حذفه.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 animate-fade-in">
      <Link to="/سجلات-الوقود" className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300 flex items-center">
        <ArrowRight className="h-5 w-5 ml-2" />
        <span>العودة إلى سجلات الوقود</span>
      </Link>

      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">تفاصيل سجل الوقود</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-bg rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4 flex items-center text-gray-900 dark:text-white">
            <Droplet className="h-6 w-6 ml-2" />
            معلومات التزود بالوقود
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">التاريخ</p>
              <p className="text-gray-900 dark:text-white">{formatDate(fuelRecord.date)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">كمية الوقود</p>
              <p className="text-gray-900 dark:text-white">{Number(fuelRecord.fuel_amount || 0).toFixed(1)} لتر</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">نوع الوقود</p>
              <p className="text-gray-900 dark:text-white">{fuelRecord.fuel_type}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">التكلفة</p>
              <p className="text-gray-900 dark:text-white">{formatCurrency(fuelRecord.cost)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">الرصيد المتبقي باللتر</p>
              <p className="text-gray-900 dark:text-white">{Number(fuelRecord.remaining_liters || 0).toFixed(1)} لتر</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">الرصيد المتبقي بالجنيه</p>
              <p className="text-gray-900 dark:text-white">{formatCurrency(fuelRecord.remaining_egp)}</p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="card-bg rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center text-gray-900 dark:text-white">
              <Car className="h-6 w-6 ml-2" />
              المركبة
            </h2>
            <p className="text-gray-900 dark:text-white">{fuelRecord.vehicle_plate || 'غير معروف'}</p>
          </div>

          <div className="card-bg rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center text-gray-900 dark:text-white">
              <User className="h-6 w-6 ml-2" />
              السائق
            </h2>
            <p className="text-gray-900 dark:text-white">{fuelRecord.driver_name || 'غير معروف'}</p>
          </div>

          <div className="card-bg rounded-lg shadow p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center text-gray-900 dark:text-white">
              <Gauge className="h-6 w-6 ml-2" />
              قراءة العداد
            </h2>
            <p className="text-gray-900 dark:text-white">{Number(fuelRecord.odometer || 0).toLocaleString()} كم</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FuelDetails;
