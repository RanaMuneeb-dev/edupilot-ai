import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  Menu,
  Search,
  Bell,
  HelpCircle,
  LogOut,
  Settings,
  User as UserIcon,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { User } from '../../types';
import { ThemeToggle } from '../common/ThemeToggle';

const routeMeta: Record<string, { title: string }> = {
  '/dashboard': { title: 'Dashboard' },
  '/ai-tutor': { title: 'AI Tutor' },
  '/documents': { title: 'Document Library' },
  '/quizzes': { title: 'Quizzes & Assessments' },
  '/learning-path': { title: 'Adaptive Learning Path' },
  '/flashcards': { title: 'Flashcards & Revision' },
  '/study-planner': { title: 'Study Planner' },
  '/analytics': { title: 'Learning Analytics' },
  '/settings': { title: 'Settings & Profile' },
};

interface TopbarProps {
  onOpenMobileNav: () => void;
  user: User | null;
  onLogout: () => void;
  notifications?: Array<{ id: string; title: string; message: string; read?: boolean }>;
}

export const Topbar: React.FC<TopbarProps> = ({
  onOpenMobileNav,
  user,
  onLogout,
  notifications = [],
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const meta = routeMeta[location.pathname] || {
    title: 'EduPilot AI',
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    navigate(`/documents?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'EP';

  return (
    <>
      <header className="min-h-[64px] bg-card border border-border rounded-[20px] shadow-card px-4 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Mobile Trigger + Single Page Title + Search */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={onOpenMobileNav}
            className="md:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-text transition-colors duration-150"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <h2 className="text-base sm:text-lg font-bold text-text truncate shrink-0">
            {meta.title}
          </h2>

          <form onSubmit={handleSearchSubmit} className="hidden sm:block relative w-52 lg:w-72 ml-2">
            <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search study materials..."
              className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-sm bg-soft border border-border rounded-xl text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary transition-colors duration-150"
            />
          </form>
        </div>

        {/* Right: Theme toggle, Help, Notifications, Profile Dropdown */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle />

          <button
            onClick={() => setShowHelpModal(true)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-primary transition-colors duration-150"
            aria-label="Help and guide"
            title="How EduPilot works"
          >
            <HelpCircle className="w-5 h-5" />
          </button>

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotifications((s) => !s)}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-primary transition-colors duration-150"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" />
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-card border border-border rounded-[20px] shadow-card p-4 z-40">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-bold text-text">Notifications</span>
                  <span className="text-xs text-muted">{notifications.length} items</span>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-muted py-4 text-center">
                    You are all caught up. Complete a quiz or upload a PDF to get adaptive updates.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className="p-2.5 rounded-xl bg-soft border border-border text-xs"
                      >
                        <p className="font-semibold text-text">{n.title}</p>
                        <p className="text-muted mt-0.5">{n.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Profile Dropdown */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setShowProfileMenu((s) => !s)}
              className="flex items-center gap-2 min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-xl border border-border bg-soft/60 hover:bg-soft transition-colors duration-150"
            >
              <div className="w-7 h-7 rounded-lg bg-primary text-on-primary text-xs font-semibold flex items-center justify-center">
                {initials}
              </div>
              <span className="hidden lg:inline text-sm font-medium text-text max-w-[120px] truncate">
                {user?.fullName || 'Student'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-muted" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-56 bg-card border border-border rounded-[20px] shadow-card py-2 z-40">
                <div className="px-4 py-2 border-b border-border">
                  <p className="text-sm font-semibold text-text truncate">
                    {user?.fullName}
                  </p>
                  <p className="text-xs text-muted truncate">{user?.email}</p>
                </div>
                <Link
                  to="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text hover:bg-soft"
                >
                  <UserIcon className="w-4 h-4 text-muted" />
                  Profile
                </Link>
                <Link
                  to="/settings"
                  onClick={() => setShowProfileMenu(false)}
                  className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-text hover:bg-soft"
                >
                  <Settings className="w-4 h-4 text-muted" />
                  Settings
                </Link>
                <div className="my-1 border-t border-border" />
                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-danger hover:bg-danger/10 text-left"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Help Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop">
          <div className="bg-card rounded-[20px] border border-border shadow-card max-w-lg w-full p-6">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-text">
                  How EduPilot AI Works
                </h3>
                <p className="text-xs text-muted">Your adaptive exam preparation cycle</p>
              </div>
            </div>
            <ol className="space-y-2.5 text-sm text-muted my-4 list-decimal pl-5">
              <li>
                <strong className="text-text">Upload Course PDFs:</strong> Go to Document
                Library to upload lecture notes or textbooks.
              </li>
              <li>
                <strong className="text-text">Ask Your AI Tutor:</strong> Get answers
                grounded in your uploaded pages with explicit page citations.
              </li>
              <li>
                <strong className="text-text">Take Topic Quizzes:</strong> Test your
                understanding with MCQs and short-answer assessments.
              </li>
              <li>
                <strong className="text-text">Follow Adaptive Recommendations:</strong>{' '}
                Review weak topics, generate flashcards, and schedule targeted study tasks.
              </li>
            </ol>
            <div className="flex justify-end">
              <button
                onClick={() => setShowHelpModal(false)}
                className="min-h-[40px] px-4 py-2 text-sm font-medium rounded-xl bg-primary text-on-primary hover:brightness-110 transition-colors duration-150"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
