import React, { useEffect, useState } from 'react';
import { Menu, User, LogOut } from 'lucide-react';
import { notificationsAPI } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

interface HeaderProps {
  setSidebarOpen: (open: boolean) => void;
}

const Header: React.FC<HeaderProps> = ({ setSidebarOpen }) => {
  const { user, logout } = useAuth();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [readIds] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('readNotifications') || '[]');
      return new Set<string>(Array.isArray(saved) ? saved : []);
    } catch {
      return new Set<string>();
    }
  });

  useEffect(() => {
    const load = async () => {
      try {
        const items = await notificationsAPI.getAll();
        setNotifications((items || []).filter((n: any) => !readIds.has(n.id)));
      } catch (_) {}
    };
    load();
    const id = setInterval(load, 60_000);
    return () => clearInterval(id);
  }, [readIds]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#eadfce] bg-[#fffaf2]/95 backdrop-blur">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="flex h-20 items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="icon-button lg:hidden"
              data-sidebar-toggle="true"
              onClick={() => setSidebarOpen(true)}
            >
              <span className="sr-only">فتح القائمة</span>
              <Menu className="h-6 w-6" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden rounded-lg border border-[#eadfce] bg-[#f8efe3] px-4 py-2 text-sm text-[#6d5d4d] md:block">
              تم صنعة بواسطة / بيشوى مجدى
            </div>

            <div className="relative">
              <button
                type="button"
                className="flex min-h-12 items-center gap-3 rounded-lg border border-[#eadfce] bg-[#fffdf9] px-2.5 py-2 text-base transition-colors hover:bg-[#f4ebdf] focus:outline-none focus:ring-2 focus:ring-[#c5aa85]"
                onClick={() => setShowProfileMenu(!showProfileMenu)}
              >
                <span className="sr-only">فتح قائمة المستخدم</span>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#efe4d5] text-[#6a5a49]">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <User className="h-5 w-5" />
                  )}
                </div>
                <span className="hidden min-w-0 md:block">
                  <span className="block max-w-40 truncate text-base font-semibold text-[#3d3329]">
                    {user?.name}
                  </span>
                  <span className="block text-xs text-[#7f6c57]">{user?.role}</span>
                </span>
              </button>

              {showProfileMenu && (
                <div className="absolute left-0 z-50 mt-3 w-64 rounded-lg border border-[#eadfce] py-2 card-bg ring-1 ring-[#eadfce]">
                  <div className="px-4 py-3 text-base text-[#5b4e40]">
                    <div className="font-bold text-[#3d3329]">{user?.name}</div>
                    <div className="mt-1 break-all text-sm text-[#8a7762]">{user?.email}</div>
                  </div>
                  <button
                    className="block w-full px-4 py-3 text-right text-base font-semibold text-[#5b4e40] hover:bg-[#f3e8da]"
                    onClick={logout}
                  >
                    <div className="flex items-center gap-2">
                      <LogOut className="h-5 w-5" />
                      تسجيل الخروج
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
