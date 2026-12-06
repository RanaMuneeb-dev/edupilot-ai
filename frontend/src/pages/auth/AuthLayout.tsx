import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export const AuthLayout: React.FC<AuthLayoutProps> = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-bg text-text flex flex-col justify-between py-6 sm:py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between mb-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-muted hover:text-primary transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to home
        </Link>
        <ThemeToggle />
      </div>

      <div className="max-w-5xl w-full mx-auto my-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Informational Panel (Desktop) */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-8 rounded-3xl bg-sidebar text-white min-h-[520px] shadow-card">
          <div>
            <Link to="/" className="inline-flex items-center">
              <Logo size="sm" variant="sidebar" showTagline={false} />
            </Link>
            <h2 className="text-3xl font-bold mt-8 leading-tight">
              Turn your study materials into a personalized path to exam readiness.
            </h2>
            <p className="text-sidebar-text text-sm mt-4 leading-relaxed">
              Upload course PDFs, PPTX slides, DOCX, or TXT notes, learn with citations, diagnose
              weak topics, and follow an adaptive study plan built from your actual quiz
              performance.
            </p>
          </div>

          <div className="space-y-3 text-sm text-sidebar-text pt-8 border-t border-white/15">
            {[
              'Document-grounded AI Tutor with page numbers',
              'Real-time weak topic detection & mastery scores',
              'Spaced flashcards & adaptive study planner',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Form Card */}
        <div className="lg:col-span-7 max-w-md w-full mx-auto">
          <div className="mb-6 flex justify-center lg:justify-start">
            <Link to="/">
              <Logo />
            </Link>
          </div>
          <div className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-card">
            <h1 className="text-2xl font-bold text-text">{title}</h1>
            <p className="text-sm text-muted mt-1 mb-6">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
};
