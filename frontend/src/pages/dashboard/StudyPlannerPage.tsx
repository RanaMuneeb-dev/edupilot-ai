import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Sparkles,
  Clock,
  Edit3,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { StudyTaskItem, AdaptiveRecommendation } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import {
  LoadingSkeleton,
  EmptyState,
  ConfirmationDialog,
} from '../../components/common/Feedback';
import { useToast } from '../../components/common/Toast';

export const StudyPlannerPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const todayIso = new Date().toISOString().slice(0, 10);

  // Task form state
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [scheduledDate, setScheduledDate] = useState(todayIso);
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [editingTask, setEditingTask] = useState<StudyTaskItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudyTaskItem | null>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'completed'>('all');

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['study-tasks', filterMode],
    queryFn: async () => {
      const res = await api.get<{ tasks: StudyTaskItem[] }>('/tasks', {
        params:
          filterMode === 'all'
            ? undefined
            : { completed: filterMode === 'completed' ? 'true' : 'false' },
      });
      return res.data.tasks;
    },
  });

  const { data: recommendations = [] } = useQuery({
    queryKey: ['adaptive-recommendations'],
    queryFn: async () => {
      const res = await api.get<{ recommendations: AdaptiveRecommendation[] }>(
        '/learning/recommendations'
      );
      return res.data.recommendations;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: {
      title: string;
      subject: string;
      topic: string;
      scheduledDate: string;
      durationMinutes: number;
      priority: 'low' | 'medium' | 'high';
      source?: 'manual' | 'ai_recommendation';
    }) => {
      if (editingTask) {
        await api.patch(`/tasks/${editingTask._id}`, payload);
      } else {
        await api.post('/tasks', payload);
      }
    },
    onSuccess: () => {
      showToast(editingTask ? 'Study task updated.' : 'Study task scheduled!', 'success');
      setTitle('');
      setSubject('');
      setTopic('');
      setDurationMinutes(30);
      setPriority('medium');
      setEditingTask(null);
      queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (task: StudyTaskItem) => {
      await api.patch(`/tasks/${task._id}`, { completed: !task.completed });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
      queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/tasks/${id}`);
    },
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['study-tasks'] });
      showToast('Task deleted.', 'success');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !topic.trim()) return;
    createMutation.mutate({
      title: title.trim(),
      subject: subject.trim() || 'General',
      topic: topic.trim(),
      scheduledDate,
      durationMinutes,
      priority,
      source: 'manual',
    });
  };

  // Group tasks by scheduled day for weekly/calendar overview
  const groupedByDay = tasks.reduce<Record<string, StudyTaskItem[]>>((acc, t) => {
    const key = new Date(t.scheduledDate).toISOString().slice(0, 10);
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  const sortedDays = Object.keys(groupedByDay).sort();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Personalized Study Planner"
        description="Plan your weekly study blocks and convert adaptive AI recommendations into concrete tasks."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Create/Edit Form + Day-wise Checklist */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <h3 className="text-base font-bold text-text mb-4">
              {editingTask ? 'Edit study task' : 'Schedule study task'}
            </h3>
            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <input
                type="text"
                placeholder="Task title (e.g. Revise Binary Tree Traversals)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="sm:col-span-2 min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
              <input
                type="text"
                placeholder="Subject (e.g. Data Structures)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
              <input
                type="text"
                placeholder="Topic (e.g. Binary Trees)"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
                >
                  {[15, 25, 30, 45, 60, 90, 120].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </select>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                  className="min-h-[42px] px-3 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-1">
                {editingTask && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingTask(null);
                      setTitle('');
                      setSubject('');
                      setTopic('');
                    }}
                  >
                    Cancel Edit
                  </Button>
                )}
                <Button type="submit" icon={Plus} isLoading={createMutation.isPending}>
                  {editingTask ? 'Save Task' : 'Add to Schedule'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Filter Tabs */}
          <div className="flex items-center gap-2">
            {(['all', 'pending', 'completed'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterMode(mode)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors duration-150 ${
                  filterMode === mode
                    ? 'bg-primary-soft text-primary font-semibold'
                    : 'bg-card border border-border text-muted hover:text-text'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Day-wise Checklist */}
          {isLoading ? (
            <LoadingSkeleton lines={5} />
          ) : sortedDays.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No study tasks scheduled"
              description="Add a study task above or schedule one directly from your Adaptive AI Suggestions."
            />
          ) : (
            <div className="space-y-4">
              {sortedDays.map((day) => (
                <Card key={day} padding="sm">
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-border">
                    <h4 className="text-sm font-bold text-text">
                      {new Date(`${day}T12:00:00`).toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </h4>
                    <span className="text-xs text-muted">
                      {groupedByDay[day].length} task(s)
                    </span>
                  </div>
                  <div className="space-y-2">
                    {groupedByDay[day].map((task) => (
                      <div
                        key={task._id}
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors duration-150 ${
                          task.completed
                            ? 'bg-success/10 border-success/25'
                            : 'bg-soft border-border'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            onClick={() => toggleMutation.mutate(task)}
                            className="mt-0.5 text-primary shrink-0 min-h-[24px] min-w-[24px] flex items-center justify-center"
                            aria-label="Toggle task completion"
                          >
                            {task.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-success" />
                            ) : (
                              <Circle className="w-5 h-5 text-muted" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-medium ${
                                task.completed
                                  ? 'line-through text-success'
                                  : 'text-text'
                              }`}
                            >
                              {task.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-muted">
                              <span>
                                {task.subject} · {task.topic}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {task.durationMinutes}m
                              </span>
                              <Badge
                                variant={
                                  task.priority === 'high'
                                    ? 'danger'
                                    : task.priority === 'medium'
                                    ? 'warning'
                                    : 'neutral'
                                }
                              >
                                {task.priority}
                              </Badge>
                              {task.source === 'ai_recommendation' && (
                                <Badge variant="purple">AI Suggested</Badge>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => {
                              setEditingTask(task);
                              setTitle(task.title);
                              setSubject(task.subject);
                              setTopic(task.topic);
                              setScheduledDate(
                                new Date(task.scheduledDate).toISOString().slice(0, 10)
                              );
                              setDurationMinutes(task.durationMinutes);
                              setPriority(task.priority);
                            }}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-card hover:text-primary transition-colors duration-150"
                            aria-label="Edit task"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(task)}
                            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-danger/10 hover:text-danger transition-colors duration-150"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Right: Adaptive AI Suggestions */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-primary" />
              <h3 className="text-base font-bold text-text">
                AI study suggestions
              </h3>
            </div>
            <p className="text-xs text-muted mb-4">
              Schedule these directly from your adaptive weak-topic diagnostics.
            </p>
            {recommendations.length === 0 ? (
              <p className="text-xs text-muted">
                Upload documents or finish a quiz to receive adaptive study schedule suggestions.
              </p>
            ) : (
              <div className="space-y-3">
                {recommendations.slice(0, 5).map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3.5 rounded-xl bg-soft border border-border space-y-2"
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
                    <p className="text-sm font-semibold text-text">{rec.title}</p>
                    <p className="text-xs text-muted">{rec.description}</p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="w-full"
                      icon={Plus}
                      onClick={() =>
                        createMutation.mutate({
                          title: rec.title,
                          subject: rec.subject,
                          topic: rec.topic,
                          scheduledDate: todayIso,
                          durationMinutes: rec.suggestedDurationMinutes,
                          priority: rec.priority,
                          source: 'ai_recommendation',
                        })
                      }
                    >
                      Schedule Today
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Study Task"
        message={`Remove "${deleteTarget?.title}" from your study planner?`}
        confirmLabel="Delete Task"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
