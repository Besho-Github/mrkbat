import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { tripAPI } from '../../services/api';

const TripDetails: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<any>({});

  useEffect(() => {
    const load = async () => {
      try {
        if (!id) return;
        const data = await tripAPI.getById(id);
        setTrip(data);
        setFormData({
          purpose: data?.purpose || '',
          start_location: data?.start_location || '',
          end_location: data?.end_location || '',
          status: data?.status || 'scheduled',
          notes: data?.notes || '',
        });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { id, value } = e.target;
    setFormData((p: any) => ({ ...p, [id]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    try {
      await tripAPI.update(id, {
        vehicle_id: trip.vehicle_id,
        driver_id: trip.driver_id,
        start_time: trip.start_time,
        end_time: trip.end_time,
        start_location: formData.start_location,
        end_location: formData.end_location,
        status: formData.status,
        distance: trip.distance,
        purpose: formData.purpose,
        fuel_consumed: trip.fuel_consumed,
        notes: formData.notes,
        department_id: trip.department_id,
        passengers: trip.passengers,
      });
      alert('تم حفظ التعديلات');
      navigate('/الرحلات');
    } catch (e) {
      alert('حدث خطأ أثناء الحفظ');
    }
  };

  if (loading) return <div className="p-6">جاري التحميل...</div>;

  if (!trip) return <div className="p-6">لم يتم العثور على الرحلة</div>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">تفاصيل الرحلة</h1>
      <div className="card-bg rounded-lg shadow p-6">
        <form className="space-y-4" onSubmit={handleSave}>
          <div>
            <label htmlFor="purpose" className="block text-sm font-medium text-gray-700 dark:text-gray-300">الغرض</label>
            <input id="purpose" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={formData.purpose} onChange={handleChange} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="start_location" className="block text-sm font-medium text-gray-700 dark:text-gray-300">من</label>
              <input id="start_location" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={formData.start_location} onChange={handleChange} />
            </div>
            <div>
              <label htmlFor="end_location" className="block text-sm font-medium text-gray-700 dark:text-gray-300">إلى</label>
              <input id="end_location" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={formData.end_location} onChange={handleChange} />
            </div>
          </div>
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700 dark:text-gray-300">الحالة</label>
            <select id="status" className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={formData.status} onChange={handleChange}>
              <option value="scheduled">مجدولة</option>
              <option value="in-progress">جارية</option>
              <option value="completed">مكتملة</option>
              <option value="cancelled">ملغاة</option>
            </select>
          </div>
          <div>
            <label htmlFor="notes" className="block text-sm font-medium text-gray-700 dark:text-gray-300">ملاحظات</label>
            <textarea id="notes" rows={3} className="input mt-1 dark:bg-[#1a1a1a] dark:border-transparent" value={formData.notes} onChange={handleChange} />
          </div>
          <div className="flex justify-end">
            <button type="button" className="btn bg-gray-200 text-gray-800 dark:bg-[#101010] dark:text-gray-200 mr-2" onClick={() => navigate('/الرحلات')}>إلغاء</button>
            <button type="submit" className="btn bg-[#101010] text-white">حفظ</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TripDetails;