import React, { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

export const AppShell: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    enabled: isAuthenticated,
    queryFn: async () => {
      const res = await api.get<{
        notifications: Array<{ id: string; title: string; message: string; read?: boolean }>;
      }>('/learning/notifications');
      return res.data.notifications;
    },
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-bg text-text">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        user={user}
      />

      <div
        className={`flex flex-col min-h-screen transition-all duration-150 ${
          collapsed ? 'md:pl-[108px]' : 'md:pl-[288px]'
        } px-4 sm:px-6 pt-4 pb-8`}
      >
        <div className="max-w-[1440px] w-full mx-auto flex flex-col gap-4 flex-1">
          <div className="sticky top-0 z-20 bg-bg pt-4 -mt-4 pb-1">
            <Topbar
              onOpenMobileNav={() => setMobileOpen(true)}
              user={user}
              onLogout={handleLogout}
              notifications={notifications}
            />
          </div>

          <main className="flex-1 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};
