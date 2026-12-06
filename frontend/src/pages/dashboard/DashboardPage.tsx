import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  FileText,
  ClipboardCheck,
  Award,
  ArrowRight,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Bot,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { api, extractApiError } from '../../services/api';
import { AdaptiveRecommendation } from '../../types';
import { StatCard, ChartCard } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/Feedback';

interface OverviewResponse {
  stats: {
    totalStudyHours: number;
    documentsUploaded: number;
    quizzesCompleted: number;
    overallMastery: number | null;
    flashcardsCount: number;
  };
  weeklyActivity: Array<{ day: string; date: string; minutes: number; hours: number }>;
  quizPerformance: Array<{ id: string; title: string; percentage: number; date: string }>;
  topicMasteryChart: Array<{ topic: string; mastery: number; subject: string }>;
  continueLearning: Array<{
    id: string;
    title: string;
    subject: string;
    topics: string[];
    pageCount: number;
    lastStudiedAt: string;
  }>;
  weakTopics: Array<{
    id: string;
    topic: string;
    subject: string;
    masteryScore: number;
    learningLevel: string;
    trend: string;
  }>;
  recommendations: AdaptiveRecommendation[];
  recentActivity: Array<{
    id: string;
    type: 'document' | 'quiz' | 'tutor' | 'mastery';
    title: string;
    detail: string;
    timestamp: string;
  }>;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'var(--color-card)',
  borderColor: 'var(--color-border)',
  color: 'var(--color-text)',
  borderRadius: '12px',
  fontSize: '12px',
};

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learning-overview'],
    queryFn: async () => {
      const res = await api.get<OverviewResponse>('/learning/overview');
      return res.data;
    },
  });

  const firstName = user?.fullName?.split(' ')[0] || 'Student';
  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <LoadingSkeleton lines={3} />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error ? extractApiError(error).message : 'Unable to load dashboard overview.'}
        onRetry={() => refetch()}
      />
    );
  }

  const {
    stats,
    weeklyActivity,
    quizPerformance,
    topicMasteryChart,
    continueLearning,
    weakTopics,
    recommendations,
    recentActivity,
  } = data;

  const weakest = weakTopics[0];
  const greetingHelper = weakest
    ? `Your weakest topic is ${weakest.topic} (${weakest.masteryScore}%) — let's strengthen it today.`
    : 'Upload your course PDFs or open AI Tutor to start your study session.';

  return (
    <div className="grid grid-cols-1 min-[1180px]:grid-cols-[1fr_320px] gap-4 items-start">
      {/* Main Column */}
      <div className="space-y-4 min-w-0">
        {/* Compact Greeting Card */}
        <div className="rounded-[20px] bg-soft border border-border p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">{formattedDate}</p>
              <h1 className="text-2xl font-bold text-text mt-0.5 tracking-tight">
                {getGreeting()}, {firstName}
              </h1>
              <p className="text-sm text-muted mt-1">{greetingHelper}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button icon={Bot} onClick={() => navigate('/ai-tutor')}>
                Open AI Tutor
              </Button>
              <Button variant="secondary" icon={FileText} onClick={() => navigate('/documents')}>
                Upload PDF
              </Button>
            </div>
          </div>

          {/* Compact Stats Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-border">
            <StatCard
              label="Study time"
              value={`${stats.totalStudyHours}h`}
              sublabel="Logged hours"
              icon={Clock}
            />
            <StatCard
              label="Quiz accuracy"
              value={stats.overallMastery !== null ? `${stats.overallMastery}%` : '—'}
              sublabel={`${stats.quizzesCompleted} completed`}
              icon={Award}
            />
            <StatCard
              label="Weak topics"
              value={weakTopics.filter((w) => w.masteryScore < 70).length}
              sublabel="Below 70% mastery"
              icon={AlertTriangle}
            />
            <StatCard
              label="Documents"
              value={stats.documentsUploaded}
              sublabel="Ready PDFs"
              icon={ClipboardCheck}
            />
          </div>
        </div>

        {/* 2-Column Row: Topic Mastery Bar Chart + Document Progress Rings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ChartCard
            title="Topic mastery"
            subtitle="Status by topic score"
          >
            {topicMasteryChart.length === 0 ? (
              <EmptyState
                icon={Award}
                title="No topic mastery yet"
                description="Complete a quiz from your study materials to map strengths and weak topics."
                actionLabel="Create a quiz"
                onAction={() => navigate('/quizzes')}
              />
            ) : (
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={topicMasteryChart}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--color-border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="topic"
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="mastery" name="Mastery %" radius={[8, 8, 0, 0]}>
                      {topicMasteryChart.map((entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={
                            entry.mastery < 40
                              ? 'var(--color-danger)'
                              : entry.mastery < 70
                              ? 'var(--color-warning)'
                              : entry.mastery >= 85
                              ? 'var(--color-success)'
                              : 'var(--color-primary)'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>

          <Card className="flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="text-base font-bold text-text">Document progress</h3>
                <p className="text-xs text-muted mt-0.5">Recently studied PDFs</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/documents')}>
                All documents
              </Button>
            </div>

            {continueLearning.length === 0 ? (
              <div className="flex-1 flex items-center">
                <div className="w-full">
                  <EmptyState
                    icon={BookOpen}
                    title="No documents uploaded"
                    description="Upload your first PDF to unlock AI explanations, citations, and topic quizzes."
                    actionLabel="Upload your first PDF"
                    onAction={() => navigate('/documents')}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {continueLearning.map((doc) => {
                  const pct = Math.min(100, Math.max(25, (doc.topics.length || 1) * 25));
                  const r = 16;
                  const circ = 2 * Math.PI * r;
                  const dashOffset = circ - (pct / 100) * circ;
                  return (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl bg-soft border border-border flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <svg className="w-10 h-10 shrink-0 -rotate-90" viewBox="0 0 40 40">
                          <circle
                            cx="20"
                            cy="20"
                            r={r}
                            fill="none"
                            stroke="var(--color-track)"
                            strokeWidth="4"
                          />
                          <circle
                            cx="20"
                            cy="20"
                            r={r}
                            fill="none"
                            stroke="var(--color-primary)"
                            strokeWidth="4"
                            strokeDasharray={circ}
                            strokeDashoffset={dashOffset}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-text truncate">{doc.title}</h4>
                          <p className="text-xs text-muted truncate">
                            {doc.subject} · {doc.pageCount} pages
                          </p>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/ai-tutor?doc=${doc.id}`)}
                      >
                        Continue
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Quiz Performance & Weekly Activity Charts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ChartCard title="Quiz performance" subtitle="Recent assessment scores">
            {quizPerformance.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title="No completed quizzes yet"
                description="Generate a quiz from your uploaded course PDFs to track score trends."
                actionLabel="Create a quiz"
                onAction={() => navigate('/quizzes')}
              />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={quizPerformance}>
                    <defs>
                      <linearGradient id="dashPrimaryGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--color-border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="percentage"
                      name="Score %"
                      stroke="var(--color-primary)"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#dashPrimaryGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>

          <ChartCard title="Weekly study activity" subtitle="Minutes studied over 7 days">
            {weeklyActivity.every((d) => d.minutes === 0) ? (
              <EmptyState
                icon={Clock}
                title="No study sessions logged"
                description="Upload a document, chat with the AI tutor, or finish a quiz to record study time."
                actionLabel="Upload PDF"
                onAction={() => navigate('/documents')}
              />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyActivity}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--color-border)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'var(--color-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar
                      dataKey="minutes"
                      name="Minutes"
                      fill="var(--color-primary)"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </div>

        {/* Topics to Review */}
        <Card>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-bold text-text">Topics to review</h3>
              <p className="text-xs text-muted mt-0.5">Calculated from your assessment history</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/learning-path')}>
              View path
            </Button>
          </div>

          {weakTopics.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No topic mastery records yet"
              description="Complete an assessment to identify topics that need extra practice."
              actionLabel="Take first quiz"
              onAction={() => navigate('/quizzes')}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {weakTopics.map((wt) => {
                const barColor =
                  wt.masteryScore < 40
                    ? 'bg-danger'
                    : wt.masteryScore < 70
                    ? 'bg-warning'
                    : wt.masteryScore >= 85
                    ? 'bg-success'
                    : 'bg-primary';
                return (
                  <div
                    key={wt.id}
                    className="p-3.5 rounded-xl bg-soft border border-border"
                  >
                    <div className="flex items-center justify-between text-sm font-semibold mb-1.5 gap-2">
                      <span className="text-text truncate">{wt.topic}</span>
                      <span className="text-text shrink-0">{wt.masteryScore}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-track overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{ width: `${wt.masteryScore}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2 text-xs text-muted">
                      <span className="truncate">{wt.subject}</span>
                      <span className="shrink-0">{wt.learningLevel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Right Column (320px on >= 1180px) */}
      <div className="space-y-4">
        {/* Today's Plan */}
        <Card>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text">Today&apos;s plan</h3>
                <p className="text-xs text-muted">Adaptive next steps</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/learning-path')}>
              Path
            </Button>
          </div>

          {recommendations.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="No plan items yet"
              description="Upload a PDF or finish a quiz to generate personalized recommendations."
              actionLabel="Upload PDF"
              onAction={() => navigate('/documents')}
            />
          ) : (
            <div className="space-y-3">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl border border-border bg-soft space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge
                      variant={
                        rec.priority === 'high'
                          ? 'danger'
                          : rec.priority === 'medium'
                          ? 'warning'
                          : 'purple'
                      }
                    >
                      {rec.priority}
                    </Badge>
                    <span className="text-xs text-muted">
                      {rec.suggestedDurationMinutes} min
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-text">{rec.title}</h4>
                    <p className="text-xs text-muted mt-0.5 leading-relaxed">{rec.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={ArrowRight}
                    className="w-full"
                    onClick={() =>
                      navigate(
                        rec.recommendedAction === 'revise'
                          ? `/ai-tutor?topic=${encodeURIComponent(rec.topic)}`
                          : `/quizzes?topic=${encodeURIComponent(rec.topic)}&subject=${encodeURIComponent(rec.subject)}`
                      )
                    }
                  >
                    Start
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Activity */}
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-primary" />
            <h3 className="text-base font-bold text-text">Recent activity</h3>
          </div>
          {recentActivity.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No activity yet"
              description="Uploaded PDFs, completed quizzes, and tutor sessions appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-soft border border-border"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-text leading-snug">{act.title}</p>
                    <span className="text-[11px] text-muted shrink-0">
                      {new Date(act.timestamp).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs text-muted mt-1">{act.detail}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
