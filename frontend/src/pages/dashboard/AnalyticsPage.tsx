import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  Clock,
  ClipboardCheck,
  CheckSquare,
  TrendingUp,
  AlertTriangle,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { api, extractApiError } from '../../services/api';
import { TopicMasteryItem } from '../../types';
import { PageHeader, StatCard, ChartCard } from '../../components/common/StatAndChart';
import { Card, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/Feedback';

type DateRange = '7d' | '30d' | '90d' | 'all';

interface AnalyticsOverview {
  summary: {
    overallMastery: number | null;
    studyHours: number;
    quizzesCompleted: number;
    avgQuizScore: number | null;
    completedTasksCount: number;
    knownFlashcardsCount: number;
    totalFlashcardsCount: number;
  };
  studyTimeline: Array<{ date: string; label: string; hours: number; minutes: number }>;
  strongestTopics: TopicMasteryItem[];
  weakestTopics: TopicMasteryItem[];
  topicAccuracy: Array<{
    topic: string;
    subject: string;
    masteryScore: number;
    recentAccuracy: number;
    attemptsCount: number;
  }>;
}

interface PerformanceResponse {
  performanceTrend: Array<{
    id: string;
    title: string;
    subject: string;
    percentage: number;
    date: string;
  }>;
}

interface ActivityResponse {
  sessions: Array<{
    _id: string;
    activityType: string;
    subject: string;
    topic?: string;
    durationMinutes: number;
    recordedAt: string;
  }>;
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'var(--color-card)',
  borderColor: 'var(--color-border)',
  color: 'var(--color-text)',
  borderRadius: '12px',
  fontSize: '12px',
};

export const AnalyticsPage: React.FC = () => {
  const [range, setRange] = useState<DateRange>('30d');
  const navigate = useNavigate();

  const { data: overview, isLoading, error, refetch } = useQuery({
    queryKey: ['analytics-overview', range],
    queryFn: async () => {
      const res = await api.get<AnalyticsOverview>('/analytics/overview', {
        params: { range },
      });
      return res.data;
    },
  });

  const { data: perfData } = useQuery({
    queryKey: ['analytics-performance', range],
    queryFn: async () => {
      const res = await api.get<PerformanceResponse>('/analytics/performance', {
        params: { range },
      });
      return res.data;
    },
  });

  const { data: activityData } = useQuery({
    queryKey: ['analytics-activity', range],
    queryFn: async () => {
      const res = await api.get<ActivityResponse>('/analytics/activity', {
        params: { range },
      });
      return res.data;
    },
  });

  const rangeOptions: Array<{ id: DateRange; label: string }> = [
    { id: '7d', label: 'Last 7 days' },
    { id: '30d', label: 'Last 30 days' },
    { id: '90d', label: 'Last 90 days' },
    { id: 'all', label: 'All time' },
  ];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={2} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <LoadingSkeleton lines={3} />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (error || !overview) {
    return (
      <ErrorState
        message={error ? extractApiError(error).message : 'Unable to load analytics.'}
        onRetry={() => refetch()}
      />
    );
  }

  const { summary, studyTimeline, strongestTopics, weakestTopics, topicAccuracy } = overview;
  const performanceTrend = perfData?.performanceTrend || [];
  const sessions = activityData?.sessions || [];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Learning Analytics"
        description="Metrics calculated strictly from your stored study sessions, quiz attempts, flashcards, and planner tasks."
        action={
          <div className="inline-flex rounded-xl bg-card border border-border p-1">
            {rangeOptions.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setRange(opt.id)}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-medium transition-colors duration-150 ${
                  range === opt.id
                    ? 'bg-primary text-on-primary'
                    : 'text-muted hover:text-text'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Overall mastery"
          value={summary.overallMastery !== null ? `${summary.overallMastery}%` : '—'}
          sublabel="Assessed topics"
          icon={Award}
        />
        <StatCard
          label="Study hours"
          value={`${summary.studyHours}h`}
          sublabel={`Range: ${range}`}
          icon={Clock}
        />
        <StatCard
          label="Quiz average"
          value={summary.avgQuizScore !== null ? `${summary.avgQuizScore}%` : '—'}
          sublabel={`${summary.quizzesCompleted} attempt(s)`}
          icon={ClipboardCheck}
        />
        <StatCard
          label="Completed tasks"
          value={summary.completedTasksCount}
          sublabel={`${summary.knownFlashcardsCount}/${summary.totalFlashcardsCount} cards known`}
          icon={CheckSquare}
        />
      </div>

      {/* Topic Mastery List with Thin Status Bars */}
      <Card>
        <div className="mb-4">
          <h3 className="text-base font-bold text-text">Topic mastery progress</h3>
          <p className="text-xs text-muted mt-0.5">
            Overall mastery score vs recent quiz accuracy per topic
          </p>
        </div>
        {topicAccuracy.length === 0 ? (
          <EmptyState
            icon={TrendingUp}
            title="No topic accuracy data yet"
            description="Complete assessments to compare your mastery across subjects and topics."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {topicAccuracy.map((t) => {
              const barColor =
                t.masteryScore < 40
                  ? 'bg-danger'
                  : t.masteryScore < 70
                  ? 'bg-warning'
                  : t.masteryScore >= 85
                  ? 'bg-success'
                  : 'bg-primary';
              return (
                <div
                  key={`${t.subject}-${t.topic}`}
                  className="p-3.5 rounded-xl bg-soft border border-border"
                >
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold mb-1.5">
                    <span className="text-text truncate">{t.topic}</span>
                    <span className="text-text shrink-0">{t.masteryScore}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-track overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${t.masteryScore}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted mt-2">
                    <span>{t.subject}</span>
                    <span>
                      Recent: {t.recentAccuracy}% ({t.attemptsCount} attempt
                      {t.attemptsCount === 1 ? '' : 's'})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Performance Trend Area Chart & Study Time Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Quiz performance trends"
          subtitle="Assessment scores over time"
        >
          {performanceTrend.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No quiz attempts in this window"
              description="Take a topic quiz to visualize your score progression and topic accuracy."
              actionLabel="Go to Quizzes"
              onAction={() => navigate('/quizzes')}
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={performanceTrend}>
                  <defs>
                    <linearGradient id="analyticsGrad" x1="0" y1="0" x2="0" y2="1">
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
                    tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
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
                    fill="url(#analyticsGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="Study time distribution"
          subtitle="Minutes studied per day in selected window"
        >
          {studyTimeline.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No study sessions in this range"
              description="Upload PDFs, complete quizzes, or finish planner tasks to track your study hours."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={studyTimeline}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--color-muted)', fontSize: 12 }}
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

      {/* Strongest vs Weakest + Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-success" />
            <h3 className="text-base font-bold text-text">Strongest topics</h3>
          </div>
          {strongestTopics.length === 0 ? (
            <p className="text-xs text-muted">Score 70%+ on topic assessments to appear here.</p>
          ) : (
            <div className="space-y-2.5">
              {strongestTopics.map((t) => (
                <div
                  key={t._id}
                  className="p-3 rounded-xl bg-soft border border-border flex items-center justify-between text-sm"
                >
                  <span className="font-medium text-text">{t.topic}</span>
                  <Badge variant="success">{t.masteryScore}%</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-4 h-4 text-danger" />
            <h3 className="text-base font-bold text-text">Weakest topics</h3>
          </div>
          {weakestTopics.length === 0 ? (
            <p className="text-xs text-muted">No assessed topics yet.</p>
          ) : (
            <div className="space-y-2.5">
              {weakestTopics.map((t) => (
                <div
                  key={t._id}
                  className="p-3 rounded-xl bg-soft border border-border flex items-center justify-between text-sm"
                >
                  <span className="font-medium text-text">{t.topic}</span>
                  <Badge variant={t.masteryScore < 40 ? 'danger' : 'warning'}>
                    {t.masteryScore}%
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-3">
            <Activity className="w-4 h-4 text-primary" />
            <h3 className="text-base font-bold text-text">Learning session log</h3>
          </div>
          {sessions.length === 0 ? (
            <p className="text-xs text-muted">No recorded learning sessions in this range.</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {sessions.slice(0, 12).map((s) => (
                <div
                  key={s._id}
                  className="p-2.5 rounded-xl bg-soft border border-border flex items-center justify-between text-xs"
                >
                  <div>
                    <p className="font-medium text-text capitalize">
                      {s.activityType.replace('_', ' ')} · {s.subject}
                    </p>
                    <p className="text-muted">
                      {new Date(s.recordedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant="purple">{s.durationMinutes}m</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
