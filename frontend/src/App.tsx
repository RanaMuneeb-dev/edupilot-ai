import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './components/common/ProtectedRoute';

function lazyNamed<TModule extends Record<string, React.ComponentType>>(
  loader: () => Promise<TModule>,
  exportName: keyof TModule
) {
  return lazy(async () => {
    const mod = await loader();
    return { default: mod[exportName] };
  });
}

const LandingPage = lazyNamed(() => import('./pages/public/LandingPage'), 'LandingPage');
const LoginPage = lazyNamed(() => import('./pages/auth/LoginPage'), 'LoginPage');
const RegisterPage = lazyNamed(() => import('./pages/auth/RegisterPage'), 'RegisterPage');
const ForgotPasswordPage = lazyNamed(
  () => import('./pages/auth/ForgotPasswordPage'),
  'ForgotPasswordPage'
);
const ResetPasswordPage = lazyNamed(
  () => import('./pages/auth/ResetPasswordPage'),
  'ResetPasswordPage'
);

const DashboardPage = lazyNamed(() => import('./pages/dashboard/DashboardPage'), 'DashboardPage');
const DocumentsPage = lazyNamed(() => import('./pages/dashboard/DocumentsPage'), 'DocumentsPage');
const AiTutorPage = lazyNamed(() => import('./pages/dashboard/AiTutorPage'), 'AiTutorPage');
const QuizzesPage = lazyNamed(() => import('./pages/dashboard/QuizzesPage'), 'QuizzesPage');
const LearningPathPage = lazyNamed(
  () => import('./pages/dashboard/LearningPathPage'),
  'LearningPathPage'
);
const FlashcardsPage = lazyNamed(
  () => import('./pages/dashboard/FlashcardsPage'),
  'FlashcardsPage'
);
const StudyPlannerPage = lazyNamed(
  () => import('./pages/dashboard/StudyPlannerPage'),
  'StudyPlannerPage'
);
const AnalyticsPage = lazyNamed(() => import('./pages/dashboard/AnalyticsPage'), 'AnalyticsPage');
const SettingsPage = lazyNamed(() => import('./pages/dashboard/SettingsPage'), 'SettingsPage');

const RouteFallback: React.FC = () => (
  <div className="min-h-screen bg-bg text-text flex items-center justify-center">
    <div className="flex items-center gap-2.5 text-sm font-medium text-muted">
      <Loader2 className="w-5 h-5 animate-spin text-primary" />
      <span>Loading EduPilot AI...</span>
    </div>
  </div>
);

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public & Auth Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected Workspace Routes */}
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/ai-tutor" element={<AiTutorPage />} />
          <Route path="/quizzes" element={<QuizzesPage />} />
          <Route path="/learning-path" element={<LearningPathPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/study-planner" element={<StudyPlannerPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
