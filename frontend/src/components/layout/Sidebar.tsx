import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Bot,
  FileText,
  ClipboardCheck,
  Compass,
  Layers,
  CalendarDays,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { User } from '../../types';

export const navItems = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'AI Tutor', to: '/ai-tutor', icon: Bot },
  { label: 'Document Library', to: '/documents', icon: FileText },
  { label: 'Quizzes', to: '/quizzes', icon: ClipboardCheck },
  { label: 'Learning Path', to: '/learning-path', icon: Compass },
  { label: 'Flashcards', to: '/flashcards', icon: Layers },
  { label: 'Study Planner', to: '/study-planner', icon: CalendarDays },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
  { label: 'Settings', to: '/settings', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: User | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  user,
}) => {
  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'EP';

  const sidebarContent = (isMobile = false) => (
    <div
      className={`flex flex-col h-full bg-sidebar text-sidebar-text ${
        isMobile ? 'rounded-r-3xl' : 'rounded-3xl border border-white/10'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        <NavLink
          to="/dashboard"
          onClick={isMobile ? onCloseMobile : undefined}
          className="rounded-xl"
        >
          <Logo collapsed={!isMobile && collapsed} variant="sidebar" />
        </NavLink>
        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-sidebar-text hover:bg-white/8 hover:text-white transition-colors duration-150"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-sidebar-text/80 hover:bg-white/8 hover:text-white transition-colors duration-150"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={isMobile ? onCloseMobile : undefined}
              title={!isMobile && collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `group flex items-center gap-3 min-h-[42px] px-3 py-2 rounded-xl text-sm transition-colors duration-150 ${
                  isActive
                    ? 'bg-sidebar-active text-sidebar-active-text font-semibold'
                    : 'text-sidebar-text font-medium hover:bg-white/8 hover:text-white'
                } ${!isMobile && collapsed ? 'justify-center px-2' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive
                        ? 'text-sidebar-active-text'
                        : 'text-sidebar-text/85 group-hover:text-white'
                    }`}
                  />
                  {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User Footer */}
      <div className="p-3 border-t border-white/10">
        <NavLink
          to="/settings"
          onClick={isMobile ? onCloseMobile : undefined}
          className={`flex items-center gap-3 p-2 min-h-[48px] rounded-xl hover:bg-white/8 transition-colors duration-150 ${
            !isMobile && collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-9 h-9 rounded-full bg-white/15 text-white font-semibold text-xs flex items-center justify-center shrink-0 border border-white/20">
            {initials}
          </div>
          {(isMobile || !collapsed) && (
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {user?.fullName || 'Student'}
              </p>
              <p className="text-xs text-sidebar-text/75 truncate">
                {user?.program || user?.email || 'Manage account'}
              </p>
            </div>
          )}
        </NavLink>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop / Tablet Floating Persistent Sidebar */}
      <aside
        className={`hidden md:block fixed top-4 bottom-4 left-4 z-30 transition-all duration-150 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 modal-backdrop"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
