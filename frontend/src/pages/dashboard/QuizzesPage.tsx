import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  ArrowRight,
  History,
  Bot,
  AlertTriangle,
  Play,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { StudyDocument, QuizItem, QuizAttemptItem } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState } from '../../components/common/Feedback';
import { AiStatusBanner } from '../../components/common/AiStatusBanner';
import { useToast } from '../../components/common/Toast';

type QuizViewMode = 'hub' | 'taking' | 'result';

export const QuizzesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Generator Form State
  const [documentId, setDocumentId] = useState(searchParams.get('doc') || '');
  const [subject, setSubject] = useState(searchParams.get('subject') || '');
  const [topic, setTopic] = useState(searchParams.get('topic') || '');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [questionType, setQuestionType] = useState<'mixed' | 'mcq' | 'short_answer'>('mixed');
  const [enableTimer, setEnableTimer] = useState(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);
  const [genError, setGenError] = useState('');

  // Runner & Result State
  const [viewMode, setViewMode] = useState<QuizViewMode>('hub');
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeAttempt, setActiveAttempt] = useState<QuizAttemptItem | null>(null);
  const [activeTab, setActiveTab] = useState<'create' | 'saved' | 'history'>('create');

  const { data: documents = [] } = useQuery({
    queryKey: ['documents', 'ready-quiz'],
    queryFn: async () => {
      const res = await api.get<{ documents: StudyDocument[] }>('/documents', {
        params: { status: 'ready' },
      });
      return res.data.documents;
    },
  });

  const { data: quizzes = [], isLoading: loadingQuizzes } = useQuery({
    queryKey: ['quizzes'],
    queryFn: async () => {
      const res = await api.get<{ quizzes: QuizItem[] }>('/quizzes');
      return res.data.quizzes;
    },
  });

  const { data: attempts = [], isLoading: loadingHistory } = useQuery({
    queryKey: ['quiz-history'],
    queryFn: async () => {
      const res = await api.get<{ attempts: QuizAttemptItem[] }>('/quizzes/history');
      return res.data.attempts;
    },
  });

  const selectedDoc = documents.find((d) => d._id === documentId);

  useEffect(() => {
    if (selectedDoc) {
      if (!subject) setSubject(selectedDoc.subject);
      if (!topic && selectedDoc.extractedTopics.length > 0) {
        setTopic(selectedDoc.extractedTopics[0]);
      }
    }
  }, [selectedDoc, subject, topic]);

  // Timer tick during quiz taking
  useEffect(() => {
    if (viewMode !== 'taking' || !activeQuiz) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [viewMode, activeQuiz]);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ quiz: QuizItem }>('/quizzes/generate', {
        documentId: documentId || undefined,
        subject: subject.trim() || 'General',
        topic: topic.trim(),
        difficulty,
        questionCount,
        questionType,
        timeLimitMinutes: enableTimer ? timeLimitMinutes : undefined,
      });
      return res.data.quiz;
    },
    onSuccess: (quiz) => {
      setGenError('');
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      startQuiz(quiz);
      showToast('Assessment generated! Good luck.', 'success');
    },
    onError: (err) => {
      setGenError(extractApiError(err).message);
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!activeQuiz) throw new Error('No active quiz');
      const payload = {
        answers: activeQuiz.questions.map((_, idx) => ({
          questionIndex: idx,
          answer: answers[idx] || '',
        })),
        timeTakenSeconds: elapsedSeconds,
      };
      const res = await api.post<{ attempt: QuizAttemptItem }>(
        `/quizzes/${activeQuiz._id}/submit`,
        payload
      );
      return res.data.attempt;
    },
    onSuccess: (attempt) => {
      setActiveAttempt(attempt);
      setViewMode('result');
      queryClient.invalidateQueries({ queryKey: ['quiz-history'] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
      queryClient.invalidateQueries({ queryKey: ['learning-path'] });
      queryClient.invalidateQueries({ queryKey: ['topic-mastery'] });
      showToast(`Quiz graded: ${attempt.percentage}%`, 'success');
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const startQuiz = (quiz: QuizItem) => {
    setActiveQuiz(quiz);
    setCurrentIdx(0);
    setAnswers({});
    setElapsedSeconds(0);
    setActiveAttempt(null);
    setViewMode('taking');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Auto-submit if countdown expires
  useEffect(() => {
    if (
      viewMode === 'taking' &&
      activeQuiz?.timeLimitMinutes &&
      elapsedSeconds >= activeQuiz.timeLimitMinutes * 60 &&
      !submitMutation.isPending
    ) {
      submitMutation.mutate();
    }
  }, [elapsedSeconds, viewMode, activeQuiz, submitMutation]);

  if (viewMode === 'taking' && activeQuiz) {
    const q = activeQuiz.questions[currentIdx];
    const total = activeQuiz.questions.length;
    const answeredCount = Object.values(answers).filter((v) => v.trim().length > 0).length;
    const remainingSec = activeQuiz.timeLimitMinutes
      ? Math.max(0, activeQuiz.timeLimitMinutes * 60 - elapsedSeconds)
      : null;

    return (
      <div className="max-w-3xl mx-auto flex flex-col gap-5 pb-24">
        {/* Top Focus Header & Progress Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="purple">{activeQuiz.subject}</Badge>
            <h1 className="text-xl font-bold text-text mt-1">{activeQuiz.title}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-card border border-border text-sm font-medium flex items-center gap-2 text-text">
              <Clock className="w-4 h-4 text-primary" />
              {remainingSec !== null ? (
                <span className={remainingSec < 60 ? 'text-danger' : ''}>
                  Left: {formatTimer(remainingSec)}
                </span>
              ) : (
                <span>{formatTimer(elapsedSeconds)}</span>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setViewMode('hub');
                setActiveQuiz(null);
              }}
            >
              Exit
            </Button>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-muted mb-1.5">
            <span>
              Question {currentIdx + 1} of {total}
            </span>
            <span>{answeredCount} answered</span>
          </div>
          <div className="h-2 rounded-full bg-track overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-150"
              style={{ width: `${((currentIdx + 1) / total) * 100}%` }}
            />
          </div>
        </div>

        <Card>
          <div className="flex items-center justify-between gap-2 mb-3">
            <Badge variant="neutral">{q.topic}</Badge>
            <Badge variant="purple" className="capitalize">
              {q.type === 'mcq' ? 'Multiple choice' : 'Short answer'} · {q.difficulty}
            </Badge>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-text leading-relaxed">
            {q.questionText}
          </h2>

          <div className="mt-5">
            {q.type === 'mcq' && q.options ? (
              <div className="space-y-3">
                {q.options.map((opt) => {
                  const selected = answers[currentIdx] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [currentIdx]: opt }))}
                      className={`w-full min-h-[56px] text-left px-4 py-3.5 rounded-xl border text-sm transition-colors duration-150 ${
                        selected
                          ? 'border-primary bg-primary-soft text-text font-semibold'
                          : 'border-border bg-soft/60 hover:bg-soft text-text'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                rows={4}
                value={answers[currentIdx] || ''}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [currentIdx]: e.target.value }))
                }
                placeholder="Write a clear, concise answer..."
                className="w-full p-4 rounded-xl bg-soft border border-border text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
            )}
          </div>
        </Card>

        {/* Fixed Bottom Controls Bar */}
        <div className="sticky bottom-4 z-20 bg-card border border-border rounded-[20px] shadow-card p-3.5 flex items-center justify-between gap-3">
          <Button
            variant="outline"
            disabled={currentIdx === 0}
            icon={ArrowLeft}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
          >
            Previous
          </Button>

          {currentIdx < total - 1 ? (
            <Button
              icon={ArrowRight}
              onClick={() => setCurrentIdx((i) => Math.min(total - 1, i + 1))}
            >
              Next question
            </Button>
          ) : (
            <Button
              onClick={() => submitMutation.mutate()}
              isLoading={submitMutation.isPending}
              icon={CheckCircle2}
            >
              Submit quiz
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (viewMode === 'result' && activeAttempt) {
    return (
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-text">Assessment Results</h1>
            <p className="text-sm text-muted">{activeAttempt.quizTitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setViewMode('hub')}>
              Back to Quizzes
            </Button>
            <Button onClick={() => navigate('/learning-path')}>View Updated Mastery</Button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card padding="sm">
            <p className="text-xs text-muted">Score</p>
            <p className="text-2xl font-extrabold text-text mt-1">
              {activeAttempt.score}/{activeAttempt.totalQuestions}
            </p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-muted">Percentage</p>
            <p
              className={`text-2xl font-extrabold mt-1 ${
                activeAttempt.percentage >= 70
                  ? 'text-success'
                  : activeAttempt.percentage >= 40
                  ? 'text-warning'
                  : 'text-danger'
              }`}
            >
              {activeAttempt.percentage}%
            </p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-muted">Incorrect</p>
            <p className="text-2xl font-extrabold text-danger mt-1">
              {activeAttempt.totalQuestions - activeAttempt.score}
            </p>
          </Card>
          <Card padding="sm">
            <p className="text-xs text-muted">Time taken</p>
            <p className="text-2xl font-extrabold text-text mt-1">
              {formatTimer(activeAttempt.timeTakenSeconds)}
            </p>
          </Card>
        </div>

        {/* Topic Breakdown */}
        <Card>
          <h3 className="text-base font-bold text-text mb-3">
            Topic-wise performance (mastery updated)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeAttempt.topicBreakdown.map((tb) => (
              <div
                key={tb.topic}
                className="p-3.5 rounded-xl bg-soft border border-border flex items-center justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-text">{tb.topic}</p>
                  <p className="text-xs text-muted">
                    {tb.correct} of {tb.total} correct
                  </p>
                </div>
                <Badge
                  variant={
                    tb.percentage >= 75 ? 'success' : tb.percentage >= 50 ? 'warning' : 'danger'
                  }
                >
                  {tb.percentage}%
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* Detailed Question & Mistake Review */}
        <div className="space-y-4">
          <h3 className="text-base font-bold text-text">Answer review</h3>
          {activeAttempt.answers.map((ans, idx) => (
            <Card
              key={idx}
              className={ans.isCorrect ? 'border-success/35' : 'border-danger/35'}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  {ans.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-danger shrink-0" />
                  )}
                  <span className="text-sm font-semibold text-text">
                    Question {idx + 1} · {ans.topic}
                  </span>
                </div>
                {ans.sourcePage && <Badge variant="purple">Source: Page {ans.sourcePage}</Badge>}
              </div>

              <p className="text-sm text-text mt-3 font-medium">{ans.questionText}</p>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-soft border border-border">
                  <span className="font-semibold text-muted block mb-1">Your answer</span>
                  <span className="text-text">{ans.userAnswer || 'No answer provided'}</span>
                </div>
                <div className="p-3 rounded-xl bg-success/10 border border-success/25">
                  <span className="font-semibold text-success block mb-1">Correct answer</span>
                  <span className="text-text">{ans.correctAnswer}</span>
                </div>
              </div>

              <div className="mt-3 p-3.5 rounded-xl bg-primary-soft/60 border border-primary/20 text-xs text-text leading-relaxed">
                <strong className="text-primary">Explanation:</strong> {ans.explanation}
              </div>

              {!ans.isCorrect && (
                <div className="mt-3 flex justify-end">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Bot}
                    onClick={() =>
                      navigate(
                        `/ai-tutor?topic=${encodeURIComponent(
                          `${ans.topic}: I answered "${ans.userAnswer || 'nothing'}" for "${ans.questionText}" instead of "${ans.correctAnswer}". Please explain my mistake.`
                        )}`
                      )
                    }
                  >
                    Explain My Mistake
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quizzes & Assessments"
        description="Generate topic-targeted quizzes from your study materials, test yourself, and update your mastery profile."
      />

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto">
        {[
          { id: 'create', label: 'Generate Quiz', icon: Sparkles },
          { id: 'saved', label: `Saved Quizzes (${quizzes.length})`, icon: ClipboardCheck },
          { id: 'history', label: `Attempt History (${attempts.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'create' | 'saved' | 'history')}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                active
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-muted hover:text-text hover:bg-soft'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'create' && (
        <Card className="max-w-3xl">
          <h3 className="text-base font-bold text-text mb-1">
            Create an adaptive assessment
          </h3>
          <p className="text-xs text-muted mb-5">
            Select an uploaded document or enter a subject & topic to generate validated questions.
          </p>

          <AiStatusBanner compact className="mb-4" />

          {genError && (
            <div className="mb-4 p-3.5 rounded-xl bg-warning/10 border border-warning/30 flex items-start gap-2.5 text-xs sm:text-sm text-text">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <span>{genError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-muted mb-1.5">
                Study document (optional, recommended for grounded citations)
              </label>
              <select
                value={documentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setDocumentId(id);
                  const found = documents.find((d) => d._id === id);
                  if (found) {
                    setSubject(found.subject);
                    if (found.extractedTopics[0]) setTopic(found.extractedTopics[0]);
                  }
                }}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
              >
                <option value="">No specific document (use subject & topic)</option>
                {documents.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.title} ({d.subject} · {d.pageCount} pages)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Data Structures"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Binary Trees"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
              />
              {selectedDoc && selectedDoc.extractedTopics.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {selectedDoc.extractedTopics.slice(0, 5).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTopic(t)}
                      className="text-xs px-2.5 py-1 rounded-full bg-primary-soft text-primary border border-primary/20 hover:brightness-95"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
              >
                <option value="easy">Easy (Foundation)</option>
                <option value="medium">Medium (Intermediate)</option>
                <option value="hard">Hard (Exam Challenge)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Question format
              </label>
              <select
                value={questionType}
                onChange={(e) =>
                  setQuestionType(e.target.value as 'mixed' | 'mcq' | 'short_answer')
                }
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
              >
                <option value="mixed">Mixed (MCQ + Short Answer)</option>
                <option value="mcq">Multiple Choice Only</option>
                <option value="short_answer">Short Answer Only</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">
                Number of questions
              </label>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
              >
                {[3, 5, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} questions
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 pt-5">
              <input
                id="timer-toggle"
                type="checkbox"
                checked={enableTimer}
                onChange={(e) => setEnableTimer(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <label htmlFor="timer-toggle" className="text-sm text-text">
                Countdown timer
              </label>
              {enableTimer && (
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={timeLimitMinutes}
                  onChange={(e) => setTimeLimitMinutes(Number(e.target.value) || 10)}
                  className="w-20 min-h-[36px] px-2.5 py-1 text-sm border border-border bg-soft text-text rounded-xl"
                />
              )}
              {enableTimer && <span className="text-xs text-muted">min</span>}
            </div>
          </div>

          <div className="mt-6 flex justify-end">
            <Button
              disabled={!topic.trim() || generateMutation.isPending}
              isLoading={generateMutation.isPending}
              icon={Sparkles}
              onClick={() => generateMutation.mutate()}
            >
              Generate & Start Quiz
            </Button>
          </div>
        </Card>
      )}

      {activeTab === 'saved' && (
        <div>
          {loadingQuizzes ? (
            <LoadingSkeleton lines={4} />
          ) : quizzes.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No saved quizzes yet"
              description="Generate a quiz from your uploaded study PDFs to practice and track mastery."
              actionLabel="Create First Quiz"
              onAction={() => setActiveTab('create')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {quizzes.map((qz) => (
                <Card key={qz._id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="purple">{qz.subject}</Badge>
                      <Badge variant="neutral" className="capitalize">
                        {qz.difficulty}
                      </Badge>
                    </div>
                    <h4 className="text-base font-bold text-text mt-3">{qz.title}</h4>
                    <p className="text-xs text-muted mt-1">
                      Topic: {qz.topic} · {qz.questionCount} questions
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="mt-4 w-full"
                    icon={Play}
                    onClick={() => startQuiz(qz)}
                  >
                    Take Quiz
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div>
          {loadingHistory ? (
            <LoadingSkeleton lines={4} />
          ) : attempts.length === 0 ? (
            <EmptyState
              icon={History}
              title="No completed attempts yet"
              description="Complete a quiz to see your score history, topic breakdown, and mistake explanations."
            />
          ) : (
            <div className="space-y-3">
              {attempts.map((att) => (
                <Card
                  key={att._id}
                  padding="sm"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-semibold text-text">{att.quizTitle}</h4>
                      <Badge
                        variant={
                          att.percentage >= 70
                            ? 'success'
                            : att.percentage >= 40
                            ? 'warning'
                            : 'danger'
                        }
                      >
                        {att.percentage}% ({att.score}/{att.totalQuestions})
                      </Badge>
                    </div>
                    <p className="text-xs text-muted mt-1">
                      {att.subject} · Completed {new Date(att.completedAt).toLocaleString()} · Time:{' '}
                      {formatTimer(att.timeTakenSeconds)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setActiveAttempt(att);
                      setViewMode('result');
                    }}
                  >
                    Review Answers
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
