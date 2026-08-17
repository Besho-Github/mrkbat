import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useTheme } from './contexts/ThemeContext';
import { useAuth } from './contexts/AuthContext';

// Layout
import Layout from './components/Layout/Layout';

// Pages
import Dashboard from './pages/Dashboard/Dashboard';
import Login from './pages/Auth/Login';
import VehicleList from './pages/Vehicles/VehicleList';
import VehicleDetails from './pages/Vehicles/VehicleDetails';
import DriverList from './pages/Drivers/DriverList';
import DriverDetails from './pages/Drivers/DriverDetails';
import TripList from './pages/Trips/TripList';
import TripDetails from './pages/Trips/TripDetails';
import MaintenanceList from './pages/Maintenance/MaintenanceList';
import MaintenanceDetails from './pages/Maintenance/MaintenanceDetails';
import MapPage from './pages/Map/Map';
import FuelList from './pages/Fuel/FuelList';
import FuelDetails from './pages/Fuel/FuelDetails';
import Documents from './pages/Documents/Documents';
import DocumentDetails from './pages/Documents/DocumentDetails';
import Reports from './pages/Reports/Reports';
import Settings from './pages/Settings/Settings';
import NotFound from './pages/NotFound';
import NotificationsPage from './pages/Notifications/Notifications';

function App() {
  const { theme } = useTheme();
  const { isAuthenticated, user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const RequireAdmin: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    if (!isAdmin) {
      return <Navigate to="/" replace />;
    }
    return <>{children}</>;
  };

  return (
    <div className={`${theme === 'dark' ? 'dark' : ''}`}>
      <div className="min-h-screen bg-[#f6f1e8] text-[#433b32] transition-colors duration-200 rtl">
        <Routes>
          <Route path="/تسجيل-الدخول" element={!isAuthenticated ? <Login /> : <Navigate to="/" />} />
          <Route
            path="/"
            element={isAuthenticated ? <Layout /> : <Navigate to="/تسجيل-الدخول" />}
          >
            <Route index element={<Dashboard />} />
            <Route path="لوحة-التحكم" element={<Dashboard />} />
            <Route path="المركبات" element={<VehicleList />} />
            <Route path="المركبات/:id" element={<VehicleDetails />} />
            <Route path="السائقين" element={<DriverList />} />
            <Route path="السائقين/:id" element={<DriverDetails />} />
            <Route path="الرحلات" element={<TripList />} />
            <Route path="الرحلات/:id" element={<TripDetails />} />
            <Route path="الصيانة" element={<MaintenanceList />} />
            <Route path="الصيانة/:id" element={<MaintenanceDetails />} />
            <Route path="الخريطة" element={<RequireAdmin><MapPage /></RequireAdmin>} />
            <Route path="الوقود" element={<FuelList />} />
            <Route path="الوقود/:id" element={<FuelDetails />} />
            <Route path="المستندات" element={<RequireAdmin><Documents /></RequireAdmin>} />
            <Route path="المستندات/:id" element={<RequireAdmin><DocumentDetails /></RequireAdmin>} />
            <Route path="التقارير" element={<RequireAdmin><Reports /></RequireAdmin>} />
            <Route path="الإعدادات" element={<RequireAdmin><Settings /></RequireAdmin>} />
            <Route path="الإشعارات" element={<RequireAdmin><NotificationsPage /></RequireAdmin>} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;