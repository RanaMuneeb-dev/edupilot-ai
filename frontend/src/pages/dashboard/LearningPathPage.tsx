import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Bot,
  ClipboardCheck,
  Info,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { TopicMasteryItem, AdaptiveRecommendation } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState, ErrorState } from '../../components/common/Feedback';

interface LearningPathResponse {
  currentStage: string;
  averageMastery: number | null;
  heuristicNote: string;
  masteries: TopicMasteryItem[];
  completedTopics: TopicMasteryItem[];
  intermediateTopics: TopicMasteryItem[];
  weakTopics: TopicMasteryItem[];
  unassessedTopics: Array<{ topic: string; subject: string }>;
  recommendedNextTopic: AdaptiveRecommendation | null;
  recommendations: AdaptiveRecommendation[];
  recentAttemptsCount: number;
}

export const LearningPathPage: React.FC = () => {
  const navigate = useNavigate();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learning-path'],
    queryFn: async () => {
      const res = await api.get<LearningPathResponse>('/learning/path');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={3} />
        <Card>
          <LoadingSkeleton lines={6} />
        </Card>
      </div>
    );
  }

  if (error || !data) {
    return (
      <ErrorState
        message={error ? extractApiError(error).message : 'Could not load learning path.'}
        onRetry={() => refetch()}
      />
    );
  }

  const levelBadgeVariant = (level: TopicMasteryItem['learningLevel']) => {
    switch (level) {
      case 'Strong / Revision':
        return 'success';
      case 'Intermediate':
        return 'purple';
      case 'Guided Practice':
        return 'warning';
      case 'Foundation':
        return 'danger';
    }
  };

  const renderTrend = (trend: TopicMasteryItem['trend']) => {
    if (trend === 'up') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-success">
          <TrendingUp className="w-3.5 h-3.5" /> Improving
        </span>
      );
    }
    if (trend === 'down') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-danger">
          <TrendingDown className="w-3.5 h-3.5" /> Declining
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
        <Minus className="w-3.5 h-3.5" /> Stable
      </span>
    );
  };

  const nextPct = data.recommendedNextTopic?.masteryScore ?? 0;
  const ringRadius = 32;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (nextPct / 100) * ringCirc;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Adaptive Learning Path"
        description="Your dynamic study roadmap—updated automatically after every completed assessment."
        action={
          <Button icon={ClipboardCheck} onClick={() => navigate('/quizzes')}>
            Take Assessment
          </Button>
        }
      />

      {/* Current Stage & Focus Card for Next Topic */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Compass className="w-4 h-4" />
            Current learning stage
          </div>
          <h2 className="text-2xl font-bold text-text mt-1.5">
            {data.currentStage}
          </h2>
          <p className="text-sm text-muted mt-1.5">
            Average topic mastery:{' '}
            <strong className="text-text">
              {data.averageMastery !== null ? `${data.averageMastery}%` : 'No assessments yet'}
            </strong>
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-soft border border-border">
              <p className="text-lg font-extrabold text-success">{data.completedTopics.length}</p>
              <p className="text-xs text-muted">Strong (85%+)</p>
            </div>
            <div className="p-3 rounded-xl bg-soft border border-border">
              <p className="text-lg font-extrabold text-primary">{data.intermediateTopics.length}</p>
              <p className="text-xs text-muted">Intermediate</p>
            </div>
            <div className="p-3 rounded-xl bg-soft border border-border">
              <p className="text-lg font-extrabold text-danger">{data.weakTopics.length}</p>
              <p className="text-xs text-muted">Needs focus</p>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-7 bg-soft flex flex-col justify-between">
          {data.recommendedNextTopic ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-start gap-5">
                {/* Progress Ring */}
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--color-track)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--color-primary)"
                      strokeWidth="6"
                      strokeDasharray={ringCirc}
                      strokeDashoffset={ringOffset}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="absolute text-sm font-extrabold text-text">{nextPct}%</span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                      <Sparkles className="w-4 h-4" /> Focus next topic
                    </span>
                    <Badge
                      variant={
                        data.recommendedNextTopic.priority === 'high'
                          ? 'danger'
                          : data.recommendedNextTopic.priority === 'medium'
                          ? 'warning'
                          : 'purple'
                      }
                    >
                      {data.recommendedNextTopic.priority} priority
                    </Badge>
                  </div>
                  <h3 className="text-xl font-bold text-text mt-1.5">
                    {data.recommendedNextTopic.title}
                  </h3>
                  <p className="text-sm text-muted mt-1.5 leading-relaxed">
                    {data.recommendedNextTopic.description}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center gap-3">
                <Button
                  icon={ClipboardCheck}
                  onClick={() =>
                    navigate(
                      `/quizzes?topic=${encodeURIComponent(
                        data.recommendedNextTopic!.topic
                      )}&subject=${encodeURIComponent(data.recommendedNextTopic!.subject)}`
                    )
                  }
                >
                  Practice {data.recommendedNextTopic.topic}
                </Button>
                <Button
                  variant="secondary"
                  icon={Bot}
                  onClick={() =>
                    navigate(
                      `/ai-tutor?topic=${encodeURIComponent(data.recommendedNextTopic!.topic)}`
                    )
                  }
                >
                  Revise with AI Tutor
                </Button>
              </div>
            </>
          ) : (
            <div className="my-auto">
              <h3 className="text-lg font-bold text-text">Start your adaptive cycle</h3>
              <p className="text-sm text-muted mt-1.5">
                Upload a course PDF or complete your first quiz so EduPilot AI can compute per-topic
                mastery and recommend what to study next.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button onClick={() => navigate('/documents')}>Upload PDF</Button>
                <Button variant="secondary" onClick={() => navigate('/quizzes')}>
                  Take Quiz
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Topic Mastery Table */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-text">Topic mastery breakdown</h3>
            <p className="text-xs text-muted">
              Levels: Foundation (&lt;40), Guided Practice (40–69), Intermediate (70–84), Strong
              (85+)
            </p>
          </div>
        </div>

        {data.masteries.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="No assessed topics yet"
            description="Complete a quiz on any topic to initialize your mastery scores and unlock adaptive recommendations."
            actionLabel="Go to Quizzes"
            onAction={() => navigate('/quizzes')}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-y-2">
              <thead>
                <tr className="text-xs font-semibold text-muted">
                  <th className="py-2 pr-4">Topic</th>
                  <th className="py-2 px-4">Subject</th>
                  <th className="py-2 px-4">Mastery</th>
                  <th className="py-2 px-4">Learning level</th>
                  <th className="py-2 px-4">Trend</th>
                  <th className="py-2 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {data.masteries.map((m) => (
                  <tr key={m._id} className="bg-soft">
                    <td className="py-3 pl-4 pr-4 font-semibold text-text rounded-l-xl">
                      {m.topic}
                    </td>
                    <td className="py-3 px-4 text-muted">{m.subject}</td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-24 h-2 rounded-full bg-track overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              m.masteryScore < 40
                                ? 'bg-danger'
                                : m.masteryScore < 70
                                ? 'bg-warning'
                                : m.masteryScore < 85
                                ? 'bg-primary'
                                : 'bg-success'
                            }`}
                            style={{ width: `${m.masteryScore}%` }}
                          />
                        </div>
                        <span className="font-semibold text-text">{m.masteryScore}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge variant={levelBadgeVariant(m.learningLevel)}>{m.learningLevel}</Badge>
                    </td>
                    <td className="py-3 px-4">{renderTrend(m.trend)}</td>
                    <td className="py-3 pl-4 pr-3 text-right rounded-r-xl">
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={ArrowRight}
                        onClick={() =>
                          navigate(
                            `/quizzes?topic=${encodeURIComponent(m.topic)}&subject=${encodeURIComponent(
                              m.subject
                            )}`
                          )
                        }
                      >
                        Practice
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Recommendations Queue + Unassessed Topics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-warning" />
            <h3 className="text-base font-bold text-text">
              Adaptive recommendations ({data.recommendations.length})
            </h3>
          </div>
          {data.recommendations.length === 0 ? (
            <p className="text-sm text-muted">
              No recommendations yet. Upload documents or finish a quiz first.
            </p>
          ) : (
            <div className="space-y-3">
              {data.recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl bg-soft border border-border flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-text">{rec.title}</p>
                    <p className="text-xs text-muted mt-0.5">{rec.description}</p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      navigate(
                        `/quizzes?topic=${encodeURIComponent(rec.topic)}&subject=${encodeURIComponent(
                          rec.subject
                        )}`
                      )
                    }
                  >
                    Go
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4 text-primary" />
            <h3 className="text-base font-bold text-text">
              Unassessed document topics ({data.unassessedTopics.length})
            </h3>
          </div>
          {data.unassessedTopics.length === 0 ? (
            <p className="text-sm text-muted">
              All extracted topics from your uploaded documents have been assessed!
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {data.unassessedTopics.map((u) => (
                <button
                  key={`${u.subject}-${u.topic}`}
                  onClick={() =>
                    navigate(
                      `/quizzes?topic=${encodeURIComponent(u.topic)}&subject=${encodeURIComponent(
                        u.subject
                      )}`
                    )
                  }
                  className="min-h-[36px] px-3 py-1.5 rounded-full bg-soft border border-border hover:border-primary text-xs font-medium text-text transition-colors duration-150"
                >
                  {u.topic} · <span className="text-muted">{u.subject}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Heuristic Transparency Note */}
      <div className="p-4 rounded-[20px] bg-soft border border-border flex items-start gap-3 text-xs text-muted">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <p>{data.heuristicNote}</p>
      </div>
    </div>
  );
};
