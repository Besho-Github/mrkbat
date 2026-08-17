import React, { useEffect, useRef } from 'react';
import { NavLink } from 'react-router-dom';
import {
  X,
  Car,
  Users,
  Wrench,
  Fuel,
  FileText,
  BarChart,
  Settings,
  Home,
  Calendar,
  Map as MapIcon,
  Bell,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const mainLinks = [
  { path: 'لوحة-التحكم', name: 'لوحة التحكم', icon: Home },
  { path: 'المركبات', name: 'المركبات', icon: Car },
  { path: 'السائقين', name: 'السائقين', icon: Users },
  { path: 'الرحلات', name: 'الرحلات', icon: Calendar },
  { path: 'الخريطة', name: 'الخريطة', icon: MapIcon },
  { path: 'الصيانة', name: 'الصيانة', icon: Wrench },
  { path: 'الوقود', name: 'الوقود', icon: Fuel },
  { path: 'المستندات', name: 'المستندات', icon: FileText },
  { path: 'الإشعارات', name: 'الإشعارات', icon: Bell },
];

const adminLinks = [
  { path: 'التقارير', name: 'التقارير والتحليلات', icon: BarChart },
  { path: 'الإعدادات', name: 'الإعدادات', icon: Settings },
];

const Sidebar: React.FC<SidebarProps> = ({ sidebarOpen, setSidebarOpen }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    const clickHandler = ({ target }: MouseEvent) => {
      if (!sidebar.current || !trigger.current) return;
      if (
        !sidebarOpen ||
        sidebar.current.contains(target as Node) ||
        trigger.current.contains(target as Node)
      ) return;
      setSidebarOpen(false);
    };
    document.addEventListener('click', clickHandler);
    return () => document.removeEventListener('click', clickHandler);
  }, [sidebarOpen, setSidebarOpen]);

  useEffect(() => {
    const keyHandler = ({ key }: KeyboardEvent) => {
      if (sidebarOpen && key === 'Escape') setSidebarOpen(false);
    };
    document.addEventListener('keydown', keyHandler);
    return () => document.removeEventListener('keydown', keyHandler);
  }, [sidebarOpen, setSidebarOpen]);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-h-12 items-center gap-3 rounded-lg px-3 py-3 text-lg font-bold transition duration-150 ${
      isActive
        ? 'bg-[#e7d8c3] text-[#3e342a]'
        : 'text-[#5a4d3f] hover:bg-[#f1e7da] hover:text-[#3e342a]'
    }`;

  const renderLink = (link: { path: string; name: string; icon: React.ElementType }) => (
    <li key={link.path}>
      <NavLink
        to={link.path}
        className={linkClass}
        data-guide={`nav-${link.path}`}
        onClick={() => setSidebarOpen(false)}
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f3eadf]">
          <link.icon className="h-5 w-5" />
        </span>
        <span className="truncate font-bold">{link.name}</span>
      </NavLink>
    </li>
  );

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-gray-900 bg-opacity-30 transition-opacity duration-200 lg:hidden ${
          sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden="true"
        onClick={() => setSidebarOpen(false)}
      />

      <div
        id="sidebar"
        ref={sidebar}
        className={`fixed right-0 top-0 z-50 h-screen w-72 flex-shrink-0 overflow-y-scroll border-l border-[#e7d8c3] bg-[#fbf7f1] p-5 transition-transform duration-200 ease-in-out no-scrollbar rtl lg:static lg:right-auto lg:top-auto lg:w-80 lg:translate-x-0 lg:overflow-y-auto ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-72'
        }`}
      >
        <div className="mb-8 flex items-center justify-between border-b border-[#eadfce] pb-5">
          <div className="flex min-w-0 items-center gap-3">
            <img src="/hy2a.png" alt="شعار ادارة المركبات" className="h-11 w-11 flex-shrink-0" />
            <span className="truncate text-2xl font-bold leading-tight text-[#3e342a]">
              ادارة المركبات
            </span>
          </div>

          <button
            ref={trigger}
            className="icon-button lg:hidden"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-controls="sidebar"
            aria-expanded={sidebarOpen}
          >
            <span className="sr-only">إغلاق القائمة</span>
            <X className="h-6 w-6" />
          </button>
        </div>

        <nav className="space-y-8">
          <div>
            <h3 className="mb-4 px-3 text-base font-bold uppercase text-[#7b6a55]">
              القائمة الرئيسية
            </h3>
            <ul className="space-y-2">
              {mainLinks
                .filter((link) => isAdmin || !['الخريطة', 'المستندات', 'الإشعارات'].includes(link.path))
                .map(renderLink)}
            </ul>
          </div>

          {isAdmin && (
            <div>
              <h3 className="mb-4 px-3 text-base font-bold uppercase text-[#7b6a55]">
                الأدوات
              </h3>
              <ul className="space-y-2">{adminLinks.map(renderLink)}</ul>
            </div>
          )}
        </nav>
      </div>
    </>
  );
};

export default Sidebar;
