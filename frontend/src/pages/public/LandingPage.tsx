import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  FileText,
  Brain,
  Target,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  ShieldCheck,
  X,
  Compass,
  Menu,
} from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { ThemeToggle } from '../../components/common/ThemeToggle';
import { Button } from '../../components/common/UI';
import { useAuth } from '../../context/AuthContext';

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contact' | null>(null);

  const features = [
    {
      icon: FileText,
      title: 'AI Study Tutor',
      desc: 'Chat directly with your lecture PDFs, slides, and notes. Every explanation cites the exact source page.',
    },
    {
      icon: CheckCircle2,
      title: 'Smart Assessments',
      desc: 'Generate MCQs and short-answer questions tailored to specific chapters, topics, and difficulty levels.',
    },
    {
      icon: Compass,
      title: 'Adaptive Learning',
      desc: 'An intelligent mastery engine that adjusts what you practice next based on real quiz performance.',
    },
    {
      icon: Target,
      title: 'Weak Topic Detection',
      desc: 'Spot blind spots like Binary Trees or Graph Traversal before exam day instead of guessing.',
    },
    {
      icon: CalendarDays,
      title: 'Personalized Study Planner',
      desc: 'Turn adaptive recommendations into scheduled study blocks across your week.',
    },
    {
      icon: BarChart3,
      title: 'Progress Analytics',
      desc: 'Track study hours, quiz accuracy trends, and topic mastery growth in one clean view.',
    },
  ];

  const steps = [
    {
      step: '01',
      title: 'Upload your study materials',
      desc: 'Drop in your course PDFs, lecture notes, or lab handouts. EduPilot extracts pages and key topics automatically.',
    },
    {
      step: '02',
      title: 'Learn with your AI tutor',
      desc: 'Ask questions grounded in your actual syllabus. Request simpler explanations, examples, or summaries.',
    },
    {
      step: '03',
      title: 'Test your knowledge',
      desc: 'Take targeted topic quizzes with instant grading, mistake explanations, and source page references.',
    },
    {
      step: '04',
      title: 'Improve your weak topics',
      desc: 'Watch your mastery scores update and follow adaptive next-step recommendations to exam readiness.',
    },
  ];

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted">
            <a href="#features" className="hover:text-primary transition-colors duration-150">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-primary transition-colors duration-150">
              How It Works
            </a>
            <a href="#about" className="hover:text-primary transition-colors duration-150">
              About
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm" icon={ArrowRight}>
                  Go to Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-1.5">
            <ThemeToggle />
            <button
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-muted hover:bg-soft"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-card border-b border-border px-4 py-4 space-y-3">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-muted hover:text-primary py-1"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-muted hover:text-primary py-1"
            >
              How It Works
            </a>
            <a
              href="#about"
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-medium text-muted hover:text-primary py-1"
            >
              About
            </a>
            <div className="pt-2 flex flex-col gap-2">
              {isAuthenticated ? (
                <Link to="/dashboard">
                  <Button className="w-full">Go to Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login">
                    <Button variant="outline" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button className="w-full">Get Started Free</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="pt-14 pb-20 sm:pt-20 sm:pb-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-soft text-primary text-xs font-semibold mb-6 border border-primary/20">
              <Sparkles className="w-3.5 h-3.5" />
              Adaptive university learning platform
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-text tracking-tight leading-[1.1]">
              Study Smarter. Understand Better.{' '}
              <span className="text-primary">Ace Your Exams.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-muted leading-relaxed max-w-2xl mx-auto">
              Turn your course materials into a personalized AI learning experience. Discover weak
              topics, practice intelligently, and prepare with confidence.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button size="lg" icon={ArrowRight}>
                  {isAuthenticated ? 'Open Workspace' : 'Get Started Free'}
                </Button>
              </Link>
              <a href="#features">
                <Button variant="outline" size="lg">
                  Explore Features
                </Button>
              </a>
            </div>
          </div>

          {/* Product Preview Mockup (Illustrative Product UI) */}
          <div className="mt-14 max-w-5xl mx-auto">
            <div className="rounded-3xl border border-border bg-card p-3 sm:p-5 shadow-card">
              <div className="rounded-2xl bg-soft border border-border p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-danger" />
                    <span className="w-2.5 h-2.5 rounded-full bg-warning" />
                    <span className="w-2.5 h-2.5 rounded-full bg-success" />
                    <span className="ml-2 text-xs font-medium text-muted">
                      EduPilot Adaptive Workspace — Illustrative Preview
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-primary-soft text-primary">
                    Adaptive Engine Active
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-5">
                  <div className="bg-card rounded-[20px] border border-border p-4">
                    <p className="text-xs font-medium text-muted">Topic mastery snapshot</p>
                    <div className="mt-3 space-y-2.5">
                      {[
                        { name: 'Arrays & Hashing', pct: 92, color: 'bg-success' },
                        { name: 'Graph Traversal', pct: 48, color: 'bg-warning' },
                        { name: 'Binary Trees', pct: 35, color: 'bg-danger' },
                      ].map((item) => (
                        <div key={item.name}>
                          <div className="flex justify-between text-xs font-medium mb-1">
                            <span className="text-text">{item.name}</span>
                            <span className="text-muted">{item.pct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-track overflow-hidden">
                            <div
                              className={`h-full rounded-full ${item.color}`}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-card rounded-[20px] border border-border p-4">
                    <p className="text-xs font-medium text-muted">Document-grounded tutor</p>
                    <div className="mt-3 space-y-2 text-xs">
                      <div className="p-2.5 rounded-xl bg-primary text-on-primary">
                        How does BFS differ from DFS for shortest paths?
                      </div>
                      <div className="p-2.5 rounded-xl border border-border bg-soft text-text">
                        BFS explores level-by-level using a queue, guaranteeing shortest path in
                        unweighted graphs.
                        <span className="block mt-1.5 text-xs font-semibold text-primary">
                          Source: Data_Structures_Week6.pdf · Page 14
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-sidebar text-white rounded-[20px] p-4 flex flex-col justify-between">
                    <div>
                      <span className="text-xs text-sidebar-text font-semibold">
                        Recommended next step
                      </span>
                      <h4 className="text-base font-bold mt-1.5">Revise Binary Trees</h4>
                      <p className="text-xs text-sidebar-text mt-1 leading-relaxed">
                        Your recent quiz accuracy on tree traversals was 35%. Start a 15-min
                        guided foundation quiz.
                      </p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs font-medium text-sidebar-text">
                      <span>Stage: Foundation</span>
                      <span>Adaptive</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-card border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold text-primary">
              Core capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-text mt-2">
              Everything you need to move from passive reading to exam mastery
            </h2>
            <p className="text-muted mt-3">
              Designed around the complete study loop: upload, understand, assess, diagnose, and
              revise.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="p-5 rounded-[20px] border border-border bg-soft/60 shadow-card transition-colors duration-150"
                >
                  <div className="w-11 h-11 rounded-xl bg-primary-soft text-primary flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-text">{feat.title}</h3>
                  <p className="text-sm text-muted mt-2 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 bg-soft/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-semibold text-primary">
              How it works
            </span>
            <h2 className="text-3xl sm:text-4xl font-bold text-text mt-2">
              A structured 4-step path to exam readiness
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {steps.map((s) => (
              <div
                key={s.step}
                className="bg-card rounded-[20px] border border-border p-5 shadow-card"
              >
                <span className="text-xs font-bold text-primary bg-primary-soft px-2.5 py-1 rounded-full">
                  Step {s.step}
                </span>
                <h3 className="text-base font-bold text-text mt-4">{s.title}</h3>
                <p className="text-sm text-muted mt-2 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why EduPilot AI */}
      <section id="about" className="py-20 bg-card border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <span className="text-xs font-semibold text-primary">
                Why EduPilot AI
              </span>
              <h2 className="text-3xl font-bold text-text mt-2">
                Not another generic AI chatbot
              </h2>
              <p className="text-muted mt-4 leading-relaxed">
                Standard chatbots answer single prompts and forget what you struggled with five
                minutes later. EduPilot AI closes the loop between your course documents,
                assessments, and daily revision plan.
              </p>
              <div className="mt-6 space-y-4">
                {[
                  {
                    icon: BookOpen,
                    title: 'Document-grounded with page citations',
                    text: 'Answers come from your uploaded PDFs with page numbers—and honestly state when information is absent.',
                  },
                  {
                    icon: Brain,
                    title: 'Continuous mastery tracking',
                    text: 'Every quiz attempt updates per-topic mastery scores and adjusts recommended difficulty automatically.',
                  },
                  {
                    icon: ShieldCheck,
                    title: 'Private student workspace',
                    text: 'Your uploaded lecture notes, quizzes, and analytics remain private to your account.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-3.5">
                      <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-text">{item.title}</h4>
                        <p className="text-sm text-muted mt-0.5">{item.text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-soft border border-border rounded-3xl p-6 sm:p-8">
              <h3 className="text-lg font-bold text-text mb-4">
                Generic Chatbot vs. EduPilot AI
              </h3>
              <div className="space-y-3 text-sm">
                <div className="bg-card rounded-xl p-4 border border-border">
                  <p className="font-semibold text-muted">Generic Chatbot</p>
                  <p className="text-muted mt-1">
                    No memory of topic accuracy, guesses outside syllabus, no spaced flashcards, no
                    weak-topic diagnostics.
                  </p>
                </div>
                <div className="bg-card rounded-xl p-4 border-2 border-primary shadow-card">
                  <p className="font-semibold text-primary">EduPilot AI</p>
                  <p className="text-text mt-1">
                    Extracts topics from your PDFs, quizzes you on them, tracks mastery per topic,
                    explains mistakes, and tells you exactly what to revise next.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto rounded-3xl bg-sidebar text-white p-8 sm:p-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold">
            Turn your study materials into a personalized path to exam readiness.
          </h2>
          <p className="text-sidebar-text mt-3 max-w-xl mx-auto text-sm sm:text-base">
            Create your free student workspace, upload your first PDF, and discover which topics
            need your attention today.
          </p>
          <div className="mt-7 flex justify-center">
            <Link to={isAuthenticated ? '/dashboard' : '/register'}>
              <Button
                variant="secondary"
                size="lg"
                className="bg-white text-sidebar hover:bg-white/90"
                icon={ArrowRight}
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <Logo size="sm" />
          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted">
            <a href="#features" className="hover:text-primary">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-primary">
              How It Works
            </a>
            <a href="#about" className="hover:text-primary">
              About
            </a>
            <button onClick={() => setLegalModal('contact')} className="hover:text-primary">
              Contact
            </button>
            <button onClick={() => setLegalModal('privacy')} className="hover:text-primary">
              Privacy Policy
            </button>
            <button onClick={() => setLegalModal('terms')} className="hover:text-primary">
              Terms of Service
            </button>
          </div>
          <p className="text-xs text-muted">
            © {new Date().getFullYear()} EduPilot AI. Built for learners.
          </p>
        </div>
      </footer>

      {/* Info Modal for Contact / Privacy / Terms */}
      {legalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop">
          <div className="bg-card rounded-[20px] border border-border max-w-lg w-full p-6 shadow-card">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-text capitalize">
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : legalModal === 'terms'
                  ? 'Terms of Service'
                  : 'Contact EduPilot AI'}
              </h3>
              <button
                onClick={() => setLegalModal(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-soft"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-muted space-y-3 leading-relaxed">
              {legalModal === 'privacy' && (
                <>
                  <p>
                    Uploaded study PDFs, extracted text chunks, quizzes, and learning analytics are
                    scoped strictly to your authenticated user account.
                  </p>
                  <p>
                    You can delete individual documents or your entire account and associated data
                    anytime from the Settings page.
                  </p>
                </>
              )}
              {legalModal === 'terms' && (
                <>
                  <p>
                    EduPilot AI is an educational study assistant. Mastery scores are transparent
                    learning heuristics designed to guide revision and do not replace official
                    academic grading.
                  </p>
                  <p>
                    Please upload only study materials you have permission to use for personal
                    learning.
                  </p>
                </>
              )}
              {legalModal === 'contact' && (
                <>
                  <p>
                    Questions, feedback, or hackathon demo inquiries? Reach out to the EduPilot AI
                    team at{' '}
                    <span className="font-medium text-primary">support@edupilot-ai.local</span>.
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 flex justify-end">
              <Button size="sm" onClick={() => setLegalModal(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
