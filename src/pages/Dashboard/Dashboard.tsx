import React, { useEffect, useState } from 'react';
import { Car, Users, CalendarClock, Wrench, Fuel, FileText } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { dashboardAPI, vehicleAPI } from '../../services/api';
import StatCard from './components/StatCard';
import DataCard from './components/DataCard';

interface DashboardStats {
  totalVehicles: number;
  activeVehicles: number;
  inMaintenanceVehicles: number;
  inactiveVehicles: number;
  totalDrivers: number;
  activeDrivers: number;
  totalTripsThisMonth: number;
  totalDistanceThisMonth: number;
  fuelConsumedThisMonth: number;
  fuelCostThisMonth: number;
  maintenanceCostThisMonth: number;
  upcomingMaintenance: number;
  expiringDocuments: number;
  fleetUtilization: number;
  averageFuelEfficiency: number;
  costPerKilometer: number;
  monthlySeries?: Array<{
    year: number;
    month: number;
    tripCount: number;
    distance: number;
    fuelCost: number;
    maintenanceCount: number;
  }>;
}

const emptyStats: DashboardStats = {
  totalVehicles: 0,
  activeVehicles: 0,
  inMaintenanceVehicles: 0,
  inactiveVehicles: 0,
  totalDrivers: 0,
  activeDrivers: 0,
  totalTripsThisMonth: 0,
  totalDistanceThisMonth: 0,
  fuelConsumedThisMonth: 0,
  fuelCostThisMonth: 0,
  maintenanceCostThisMonth: 0,
  upcomingMaintenance: 0,
  expiringDocuments: 0,
  fleetUtilization: 0,
  averageFuelEfficiency: 0,
  costPerKilometer: 0,
  monthlySeries: [],
};

const monthNames = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const chartTextColor = '#d4d4d4';
const chartGridColor = '#333333';
const chartTooltipStyle = {
  backgroundColor: '#141414',
  border: '1px solid #333333',
  borderRadius: '0.5rem',
  color: '#ffffff',
  fontSize: '1rem',
};
const chartLabelStyle = { color: '#ffffff', fontWeight: 700 };

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, vehiclesData] = await Promise.all([
          dashboardAPI.getStats(),
          vehicleAPI.getAll(),
        ]);
        setStats({ ...emptyStats, ...statsData });
        setVehicles(Array.isArray(vehiclesData) ? vehiclesData : []);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setLoadError(true);
        setStats(emptyStats);
        setVehicles([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex h-80 items-center justify-center">
        <div className="surface-panel text-lg font-semibold">جاري التحميل...</div>
      </div>
    );
  }

  const vehicleStatusData = [
    { name: 'نشط', value: stats.activeVehicles, color: '#d1d1d1' },
    { name: 'صيانة', value: stats.inMaintenanceVehicles, color: '#777777' },
    { name: 'غير نشط', value: stats.inactiveVehicles, color: '#AAAAAA' },
  ];

  const currentDate = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(currentDate.getDate() + 30);

  const vehiclesWithExpiringDocs = vehicles.filter((vehicle) => {
    if (!vehicle.registration_expiry && !vehicle.insurance_expiry) return false;
    const registrationExpiry = vehicle.registration_expiry ? new Date(vehicle.registration_expiry) : null;
    const insuranceExpiry = vehicle.insurance_expiry ? new Date(vehicle.insurance_expiry) : null;
    return (
      (registrationExpiry && registrationExpiry > currentDate && registrationExpiry < thirtyDaysFromNow) ||
      (insuranceExpiry && insuranceExpiry > currentDate && insuranceExpiry < thirtyDaysFromNow)
    );
  });

  const monthlyStats = (stats.monthlySeries || []).map((row) => ({
    month: monthNames[(row.month ?? 1) - 1] || `${row.month}`,
    fuelCost: row.fuelCost || 0,
    maintenanceCount: row.maintenanceCount || 0,
    tripCount: row.tripCount || 0,
    distance: row.distance || 0,
  }));

  const utilizationWidth = `${Math.min(Math.max(stats.fleetUtilization, 0), 100)}%`;
  const fuelEfficiencyWidth = `${Math.min((stats.averageFuelEfficiency / 15) * 100, 100)}%`;
  const costWidth = `${stats.costPerKilometer > 0 ? Math.min((3 / stats.costPerKilometer) * 100, 100) : 0}%`;
  const maintenanceWidth = `${Math.min((stats.inMaintenanceVehicles / Math.max(stats.totalVehicles, 1)) * 100, 100)}%`;

  return (
    <div className="animate-fade-in space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">لوحة التحكم</h1>
        </div>
        <div className="surface-panel flex items-center gap-2 py-3">
          <span className="text-base text-gray-500 dark:text-gray-400">آخر تحديث:</span>
          <span className="text-base font-semibold">{new Date().toLocaleString('ar-EG')}</span>
        </div>
      </div>

      {loadError && (
        <div className="rounded-lg bg-yellow-50 p-4 text-base font-semibold text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-200">
          تعذر تحميل بيانات لوحة التحكم من الخادم، وتم عرض القيم الافتراضية مؤقتًا.
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="إجمالي المركبات" value={stats.totalVehicles.toString()} icon={<Car />} trend="neutral" color="primary" />
        <StatCard title="إجمالي السائقين" value={stats.totalDrivers.toString()} icon={<Users />} trend="neutral" color="secondary" />
        <StatCard title="الرحلات هذا الشهر" value={stats.totalTripsThisMonth.toString()} icon={<CalendarClock />} trend="up" trendValue="+12%" color="primary" />
        <StatCard title="نسبة استخدام الأسطول" value={`${Math.round(stats.fleetUtilization)}%`} icon={<Car />} trend="up" trendValue="+5%" color="secondary" />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <DataCard title="تكلفة الوقود الشهرية">
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyStats} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="month" tick={{ fontSize: 15, fill: chartTextColor }} axisLine={{ stroke: chartGridColor }} tickLine={{ stroke: chartGridColor }} />
                <YAxis tick={{ fontSize: 15, fill: chartTextColor }} axisLine={{ stroke: chartGridColor }} tickLine={{ stroke: chartGridColor }} />
                <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartLabelStyle} formatter={(value) => [`${value} جنيه مصري`, '']} />
                <Legend wrapperStyle={{ color: chartTextColor, fontSize: '1rem' }} />
                <Bar dataKey="fuelCost" name="تكلفة الوقود" fill="#555555" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DataCard>

        <DataCard title="المسافة الشهرية وعدد الرحلات">
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyStats} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                <XAxis dataKey="month" tick={{ fontSize: 15, fill: chartTextColor }} axisLine={{ stroke: chartGridColor }} tickLine={{ stroke: chartGridColor }} />
                <YAxis yAxisId="left" orientation="left" tick={{ fontSize: 15, fill: chartTextColor }} axisLine={{ stroke: chartGridColor }} tickLine={{ stroke: chartGridColor }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 15, fill: chartTextColor }} axisLine={{ stroke: chartGridColor }} tickLine={{ stroke: chartGridColor }} />
                <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartLabelStyle} />
                <Legend wrapperStyle={{ color: chartTextColor, fontSize: '1rem' }} />
                <Line yAxisId="left" type="monotone" dataKey="distance" name="المسافة (كم)" stroke="#d1d1d1" strokeWidth={3} dot={{ r: 5 }} />
                <Line yAxisId="right" type="monotone" dataKey="tripCount" name="عدد الرحلات" stroke="#777777" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </DataCard>
      </div>

      {/* <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <DataCard title="حالة الأسطول">
          <div className="flex h-72 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={vehicleStatusData} cx="50%" cy="50%" innerRadius={70} outerRadius={95} paddingAngle={5} dataKey="value">
                  {vehicleStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={chartTooltipStyle} labelStyle={chartLabelStyle} formatter={(value) => [value, 'المركبات']} />
                <Legend wrapperStyle={{ color: chartTextColor, fontSize: '1rem' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </DataCard>

        <DataCard title="المؤشرات الرئيسية">
          <div className="space-y-5">
            <MetricRow label="كفاءة الوقود" value={`${Math.round(stats.averageFuelEfficiency * 10) / 10} كم/لتر`} width={fuelEfficiencyWidth} tone="bg-gray-600 dark:bg-[#2a2a2a]" />
            <MetricRow label="التكلفة لكل كيلومتر" value={`${Math.round(stats.costPerKilometer * 100) / 100} جنيه مصري/كم`} width={costWidth} tone="bg-gray-800 dark:bg-[#1a1a1a]" />
            <MetricRow label="المركبات تحت الصيانة" value={stats.inMaintenanceVehicles.toString()} width={maintenanceWidth} tone="bg-gray-500 dark:bg-[#333333]" />
            <MetricRow label="استخدام الأسطول" value={`${Math.round(stats.fleetUtilization)}%`} width={utilizationWidth} tone="bg-gray-700 dark:bg-[#2a2a2a]" />
          </div>
        </DataCard>

        <DataCard title="التنبيهات والإشعارات">
          <div className="space-y-4">
            <Notice icon={<Wrench />} title="صيانة قادمة" text={`${stats.upcomingMaintenance} مركبة تحتاج للمتابعة`} />
            <Notice icon={<FileText />} title="مستندات قريبة الانتهاء" text={`${vehiclesWithExpiringDocs.length} مركبة بمستندات تحتاج مراجعة`} />
            <Notice icon={<Fuel />} title="استهلاك الوقود" text={`${Math.round(stats.fuelConsumedThisMonth * 10) / 10} لتر هذا الشهر (${Math.round(stats.fuelCostThisMonth)} جنيه مصري)`} />
            <Notice icon={<CalendarClock />} title="الرحلات القادمة" text="راجع جدول الرحلات للتحديثات الجديدة" />
          </div>
        </DataCard>
      </div> */}
    </div>
  );
};

const MetricRow = ({ label, value, width, tone }: { label: string; value: string; width: string; tone: string }) => (
  <div>
    <div className="mb-2 flex items-center justify-between gap-4">
      <span className="text-base font-semibold text-gray-600 dark:text-gray-300">{label}</span>
      <span className="text-lg font-bold text-gray-900 dark:text-white">{value}</span>
    </div>
    <div className="h-3 rounded-full bg-gray-200 dark:bg-[#101010]">
      <div className={`h-3 rounded-full ${tone}`} style={{ width }} />
    </div>
  </div>
);

const Notice = ({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) => (
  <div className="flex items-start gap-3 rounded-lg border border-gray-100 bg-gray-50 p-3 dark:border-[#1f1f1f] dark:bg-[#0a0a0a]">
    <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-100 text-gray-500 dark:border-[#333333] dark:bg-[#1a1a1a] dark:text-gray-100 [&_svg]:h-5 [&_svg]:w-5">
      {icon}
    </div>
    <div>
      <h4 className="text-base font-bold text-gray-900 dark:text-white">{title}</h4>
      <p className="mt-1 text-sm leading-6 text-gray-600 dark:text-gray-300">{text}</p>
    </div>
  </div>
);

export default Dashboard;
