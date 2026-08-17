import React, { useEffect, useMemo, useState } from 'react';
import { notificationsAPI } from '../../services/api';

const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [readIds, setReadIds] = useState<Set<string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('readNotifications') || '[]');
      return new Set<string>(Array.isArray(saved) ? saved : []);
    } catch {
      return new Set<string>();
    }
  });

  const unseenItems = useMemo(() => items.filter((n) => !readIds.has(n.id)), [items, readIds]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await notificationsAPI.getAll();
      setItems(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, []);

  const markAllAsRead = () => {
    const next = new Set(readIds);
    items.forEach((n) => next.add(n.id));
    setReadIds(next);
    try {
      localStorage.setItem('readNotifications', JSON.stringify(Array.from(next)));
    } catch {}
  };

  const getBadge = (type: string) => {
    const base = 'inline-flex items-center px-2 py-0.5 rounded text-xs font-medium';
    if (type === 'danger') return `${base} bg-red-600 text-white`;
    if (type === 'warning') return `${base} bg-yellow-500 text-black`;
    return `${base} bg-gray-300 text-gray-800 dark:bg-[#1f1f1f] dark:text-gray-200`;
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between mb-2">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">الإشعارات</h1>
        <div className="flex items-center gap-2">
          <button className="btn bg-gray-200 text-gray-800 dark:bg-[#101010] dark:text-gray-200" onClick={load}>تحديث</button>
          <button className="btn bg-[#101010] text-white" onClick={markAllAsRead}>تمييز الكل كمقروء</button>
        </div>
      </div>

      <div className="card-bg rounded-lg shadow border-0 dark:border-0 p-4">
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-12 rounded-md bg-gray-100 dark:bg-[#141414] animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center text-gray-600 dark:text-gray-300">لا توجد إشعارات</div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-[#1f1f1f]">
            {items.map((n) => {
              const isUnread = !readIds.has(n.id);
              return (
                <li key={n.id} className={`py-3 ${isUnread ? 'bg-yellow-50 dark:bg-[#0f0f0f]' : ''}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={getBadge(n.type)}>{n.type === 'danger' ? 'عاجل' : 'تحذير'}</span>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">{n.title}</span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">{n.message}</div>
                      {n.dueDate && (
                        <div className="text-xs text-gray-500 mt-1">تاريخ الانتهاء: {new Date(n.dueDate).toLocaleDateString('ar-EG')}</div>
                      )}
                    </div>
                    {isUnread && (
                      <span className="text-[10px] text-yellow-700 dark:text-yellow-400">غير مقروء</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {unseenItems.length > 0 && (
        <div className="text-xs text-gray-600 dark:text-gray-400">غير المقروء: {unseenItems.length}</div>
      )}
    </div>
  );
};

export default NotificationsPage;


