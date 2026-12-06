import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  User as UserIcon,
  Sliders,
  Shield,
  Lock,
  Trash2,
  LogOut,
  Save,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractApiError, TOKEN_KEY } from '../../services/api';
import { User } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button } from '../../components/common/UI';
import { ConfirmationDialog } from '../../components/common/Feedback';
import { useToast } from '../../components/common/Toast';

export const SettingsPage: React.FC = () => {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  // Profile state
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [program, setProgram] = useState(user?.program || '');
  const [semester, setSemester] = useState(user?.semester || '');

  // Preferences state
  const [theme, setTheme] = useState<'light' | 'lavender'>(
    user?.preferences?.theme || 'light'
  );
  const [emailNotifications, setEmailNotifications] = useState(
    user?.preferences?.emailNotifications ?? true
  );
  const [studyReminders, setStudyReminders] = useState(
    user?.preferences?.studyReminders ?? true
  );
  const [explanationLanguage, setExplanationLanguage] = useState(
    user?.preferences?.explanationLanguage || 'English'
  );
  const [dailyGoal, setDailyGoal] = useState(
    user?.preferences?.dailyStudyGoalMinutes || 60
  );

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Account deletion modal
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setUniversity(user.university || '');
      setProgram(user.program || '');
      setSemester(user.semester || '');
      setTheme(user.preferences?.theme || 'light');
      setEmailNotifications(user.preferences?.emailNotifications ?? true);
      setStudyReminders(user.preferences?.studyReminders ?? true);
      setExplanationLanguage(user.preferences?.explanationLanguage || 'English');
      setDailyGoal(user.preferences?.dailyStudyGoalMinutes || 60);
    }
  }, [user]);

  const profileMutation = useMutation({
    mutationFn: async () => {
      const res = await api.patch<{ user: User }>('/profile', {
        fullName: fullName.trim(),
        university: university.trim(),
        program: program.trim(),
        semester: semester.trim(),
        preferences: {
          theme,
          emailNotifications,
          studyReminders,
          explanationLanguage,
          dailyStudyGoalMinutes: Number(dailyGoal) || 60,
        },
      });
      return res.data.user;
    },
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      showToast('Profile and preferences saved.', 'success');
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async () => {
      if (newPassword !== confirmPassword) {
        throw new Error('New passwords do not match.');
      }
      await api.patch('/profile/password', {
        currentPassword,
        newPassword,
      });
    },
    onSuccess: () => {
      setPasswordError('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully.', 'success');
    },
    onError: (err) => {
      setPasswordError(extractApiError(err).message);
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: async () => {
      await api.delete('/profile', {
        data: { password: deletePassword },
      });
    },
    onSuccess: () => {
      localStorage.removeItem(TOKEN_KEY);
      setUser(null);
      setDeleteDialogOpen(false);
      showToast('Account and all personal study data deleted.', 'info');
      navigate('/');
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader
        title="Settings & Profile"
        description="Manage your academic profile, study preferences, security, and document privacy."
      />

      {/* Profile Section */}
      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <UserIcon className="w-5 h-5 text-primary" />
          <h3 className="text-base font-bold text-text">Academic profile</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Full name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Email</label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft/60 text-sm text-muted"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">University</label>
            <input
              type="text"
              placeholder="e.g. National University of Sciences"
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Degree / program
            </label>
            <input
              type="text"
              placeholder="e.g. B.S. Computer Science"
              value={program}
              onChange={(e) => setProgram(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Semester</label>
            <input
              type="text"
              placeholder="e.g. Semester 5"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
        </div>
      </Card>

      {/* Preferences Section */}
      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <Sliders className="w-5 h-5 text-primary" />
          <h3 className="text-base font-bold text-text">Study & UI preferences</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1">Theme style</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'lavender')}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
            >
              <option value="light">Clean Light (Default)</option>
              <option value="lavender">Soft Lavender Accent</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Preferred explanation language
            </label>
            <select
              value={explanationLanguage}
              onChange={(e) => setExplanationLanguage(e.target.value)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
            >
              <option value="English">English</option>
              <option value="Simple English">Simple English</option>
              <option value="Urdu / English">Bilingual Support</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1">
              Daily study goal (minutes)
            </label>
            <input
              type="number"
              min={15}
              max={480}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(Number(e.target.value))}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
          <div className="space-y-2.5 pt-2">
            <label className="flex items-center gap-2.5 text-sm text-text cursor-pointer min-h-[32px]">
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="accent-primary"
              />
              Enable progress notifications
            </label>
            <label className="flex items-center gap-2.5 text-sm text-text cursor-pointer min-h-[32px]">
              <input
                type="checkbox"
                checked={studyReminders}
                onChange={(e) => setStudyReminders(e.target.checked)}
                className="accent-primary"
              />
              Enable adaptive revision reminders
            </label>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <Button
            icon={Save}
            isLoading={profileMutation.isPending}
            onClick={() => profileMutation.mutate()}
          >
            Save Profile & Preferences
          </Button>
        </div>
      </Card>

      {/* Security Section */}
      <Card>
        <div className="flex items-center gap-2.5 mb-5">
          <Lock className="w-5 h-5 text-primary" />
          <h3 className="text-base font-bold text-text">Security</h3>
        </div>
        {passwordError && (
          <div className="mb-4 p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs text-danger">
            {passwordError}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <input
            type="password"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          <input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          <input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="outline"
            icon={LogOut}
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
          >
            Sign Out
          </Button>
          <Button
            disabled={!currentPassword || !newPassword}
            isLoading={passwordMutation.isPending}
            onClick={() => passwordMutation.mutate()}
          >
            Change Password
          </Button>
        </div>
      </Card>

      {/* Privacy & Data Management */}
      <Card className="border-danger/35">
        <div className="flex items-center gap-2.5 mb-3">
          <Shield className="w-5 h-5 text-primary" />
          <h3 className="text-base font-bold text-text">Privacy & data control</h3>
        </div>
        <p className="text-sm text-muted leading-relaxed">
          Your uploaded PDFs, extracted page chunks, AI conversations, quizzes, and mastery metrics
          are stored privately per account and protected by ownership checks on every API route. You
          can delete individual files anytime in{' '}
          <button
            onClick={() => navigate('/documents')}
            className="text-primary font-medium hover:underline"
          >
            Document Library
          </button>
          , or permanently delete your entire account and all stored data below.
        </p>

        <div className="mt-5 pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-danger">Delete Account</p>
            <p className="text-xs text-muted">
              Permanently removes your profile, uploaded PDFs, quizzes, flashcards, and analytics.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            onClick={() => setDeleteDialogOpen(true)}
          >
            Delete Account
          </Button>
        </div>
      </Card>

      {/* Password Input + Confirmation Dialog */}
      {deleteDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop">
          <div className="bg-card rounded-[20px] border border-border shadow-card max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-text">Confirm Account Deletion</h3>
            <p className="text-sm text-muted mt-2">
              This action is permanent and removes all uploaded PDFs, quizzes, flashcards, and
              study data. Enter your password to confirm.
            </p>
            <input
              type="password"
              placeholder="Enter your password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              className="w-full mt-4 min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-danger"
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDeleteDialogOpen(false);
                  setDeletePassword('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!deletePassword}
                isLoading={deleteAccountMutation.isPending}
                onClick={() => deleteAccountMutation.mutate()}
              >
                Permanently Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationDialog
        isOpen={false}
        title=""
        message=""
        onConfirm={() => {}}
        onCancel={() => {}}
      />
    </div>
  );
};
