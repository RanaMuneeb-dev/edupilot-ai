import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Layers,
  Sparkles,
  Plus,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  CheckCircle2,
  RefreshCw,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { FlashcardItem, StudyDocument } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState } from '../../components/common/Feedback';
import { AiStatusBanner } from '../../components/common/AiStatusBanner';
import { useToast } from '../../components/common/Toast';

export const FlashcardsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  // Review deck state
  const [dueOnly, setDueOnly] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<string[] | null>(null);

  // AI Generate state
  const [genDocId, setGenDocId] = useState('');
  const [genSubject, setGenSubject] = useState('');
  const [genTopic, setGenTopic] = useState('');
  const [genCount, setGenCount] = useState(6);
  const [genError, setGenError] = useState('');

  // Manual Add state
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualFront, setManualFront] = useState('');
  const [manualBack, setManualBack] = useState('');
  const [manualTopic, setManualTopic] = useState('');
  const [manualSubject, setManualSubject] = useState('');

  const { data: documents = [] } = useQuery({
    queryKey: ['documents', 'ready-fc'],
    queryFn: async () => {
      const res = await api.get<{ documents: StudyDocument[] }>('/documents', {
        params: { status: 'ready' },
      });
      return res.data.documents;
    },
  });

  const { data: flashcards = [], isLoading } = useQuery({
    queryKey: ['flashcards', dueOnly],
    queryFn: async () => {
      const res = await api.get<{ flashcards: FlashcardItem[] }>('/flashcards', {
        params: { dueOnly: dueOnly ? 'true' : undefined },
      });
      return res.data.flashcards;
    },
  });

  const deck = useMemo(() => {
    if (!shuffledOrder) return flashcards;
    const map = new Map(flashcards.map((c) => [c._id, c]));
    const ordered = shuffledOrder.map((id) => map.get(id)).filter(Boolean) as FlashcardItem[];
    const remaining = flashcards.filter((c) => !shuffledOrder.includes(c._id));
    return [...ordered, ...remaining];
  }, [flashcards, shuffledOrder]);

  const currentCard = deck[cardIndex] || deck[0];

  const generateMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ flashcards: FlashcardItem[] }>('/flashcards/generate', {
        documentId: genDocId || undefined,
        subject: genSubject.trim() || 'General',
        topic: genTopic.trim(),
        count: genCount,
      });
      return res.data.flashcards;
    },
    onSuccess: (cards) => {
      setGenError('');
      setGenTopic('');
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      showToast(`Generated ${cards.length} flashcards.`, 'success');
    },
    onError: (err) => {
      setGenError(extractApiError(err).message);
    },
  });

  const createManualMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ flashcard: FlashcardItem }>('/flashcards', {
        front: manualFront.trim(),
        back: manualBack.trim(),
        topic: manualTopic.trim(),
        subject: manualSubject.trim() || 'General',
      });
      return res.data.flashcard;
    },
    onSuccess: () => {
      setManualFront('');
      setManualBack('');
      setManualTopic('');
      setManualSubject('');
      setShowManualForm(false);
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      showToast('Flashcard saved.', 'success');
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async (params: { id: string; result: 'known' | 'needs_revision' }) => {
      const res = await api.patch<{ flashcard: FlashcardItem }>(`/flashcards/${params.id}`, {
        reviewResult: params.result,
      });
      return res.data.flashcard;
    },
    onSuccess: (updated) => {
      setFlipped(false);
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
      if (deck.length > 1) {
        setCardIndex((prev) => (prev + 1) % deck.length);
      }
      showToast(
        updated.status === 'known'
          ? `Marked Known · Next review in ${updated.intervalDays} day(s)`
          : 'Marked Needs Revision · Scheduled for sooner review',
        'info'
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/flashcards/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      setCardIndex(0);
      showToast('Flashcard deleted.', 'success');
    },
  });

  const handleShuffle = () => {
    const ids = [...flashcards.map((c) => c._id)];
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledOrder(ids);
    setCardIndex(0);
    setFlipped(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Flashcards & Spaced Revision"
        description="Generate active-recall flashcards from your PDFs or build custom decks with adaptive review intervals."
        action={
          <Button
            variant="outline"
            icon={Plus}
            onClick={() => setShowManualForm((s) => !s)}
          >
            {showManualForm ? 'Close Card Form' : 'Add Custom Card'}
          </Button>
        }
      />

      {/* Manual Card Form */}
      {showManualForm && (
        <Card>
          <h3 className="text-base font-bold text-text mb-4">Create custom flashcard</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Subject (e.g. Algorithms)"
              value={manualSubject}
              onChange={(e) => setManualSubject(e.target.value)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
            <input
              type="text"
              placeholder="Topic (e.g. Dynamic Programming)"
              value={manualTopic}
              onChange={(e) => setManualTopic(e.target.value)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
            <textarea
              rows={2}
              placeholder="Front (Question or Prompt)"
              value={manualFront}
              onChange={(e) => setManualFront(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
            <textarea
              rows={2}
              placeholder="Back (Answer or Explanation)"
              value={manualBack}
              onChange={(e) => setManualBack(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
            />
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              size="sm"
              disabled={!manualFront.trim() || !manualBack.trim() || !manualTopic.trim()}
              isLoading={createManualMutation.isPending}
              onClick={() => createManualMutation.mutate()}
            >
              Save Flashcard
            </Button>
          </div>
        </Card>
      )}

      {/* AI Flashcard Generator */}
      <Card>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-primary" />
          <h3 className="text-base font-bold text-text">Generate flashcards with AI</h3>
        </div>
        <AiStatusBanner compact className="mb-3" />
        {genError && (
          <div className="mb-3 p-3 rounded-xl bg-warning/10 border border-warning/30 flex items-start gap-2 text-xs text-text">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <span>{genError}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={genDocId}
            onChange={(e) => {
              const id = e.target.value;
              setGenDocId(id);
              const found = documents.find((d) => d._id === id);
              if (found) {
                setGenSubject(found.subject);
                if (found.extractedTopics[0]) setGenTopic(found.extractedTopics[0]);
              }
            }}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
          >
            <option value="">Any / Custom Topic</option>
            {documents.map((d) => (
              <option key={d._id} value={d._id}>
                {d.title}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Subject"
            value={genSubject}
            onChange={(e) => setGenSubject(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          <input
            type="text"
            placeholder="Topic"
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-border bg-soft text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary"
          />
          <select
            value={genCount}
            onChange={(e) => setGenCount(Number(e.target.value))}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-border text-sm bg-soft text-text focus:outline-none focus:bg-card focus:border-primary"
          >
            {[4, 6, 8, 10].map((n) => (
              <option key={n} value={n}>
                {n} cards
              </option>
            ))}
          </select>
          <Button
            disabled={!genTopic.trim() || generateMutation.isPending}
            isLoading={generateMutation.isPending}
            onClick={() => generateMutation.mutate()}
          >
            Generate Deck
          </Button>
        </div>
      </Card>

      {/* Interactive Review Player */}
      {isLoading ? (
        <Card>
          <LoadingSkeleton lines={4} />
        </Card>
      ) : deck.length === 0 ? (
        <EmptyState
          icon={Layers}
          title={dueOnly ? 'No flashcards due right now!' : 'No flashcards saved yet'}
          description={
            dueOnly
              ? 'Switch off "Due Only" to review all saved cards, or generate a new deck.'
              : 'Generate flashcards from an uploaded PDF or add a custom card above.'
          }
          actionLabel={dueOnly ? 'Show All Cards' : 'Create Custom Card'}
          onAction={() => (dueOnly ? setDueOnly(false) : setShowManualForm(true))}
        />
      ) : (
        <div className="space-y-4">
          <div className="max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-muted">
                {Math.min(cardIndex + 1, deck.length)} / {deck.length}
              </span>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-text cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={dueOnly}
                  onChange={(e) => {
                    setDueOnly(e.target.checked);
                    setCardIndex(0);
                    setFlipped(false);
                  }}
                  className="accent-primary"
                />
                Due for review only
              </label>
            </div>
            <Button variant="outline" size="sm" icon={Shuffle} onClick={handleShuffle}>
              Shuffle
            </Button>
          </div>

          {/* Centered Rounded-3xl Flip Card */}
          {currentCard && (
            <div className="max-w-2xl mx-auto">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full text-left cursor-pointer select-none rounded-3xl border border-border bg-card p-7 sm:p-10 min-h-[280px] flex flex-col justify-between shadow-card hover:border-primary/50 transition-colors duration-150"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="purple">{currentCard.topic}</Badge>
                    <Badge
                      variant={
                        currentCard.status === 'known'
                          ? 'success'
                          : currentCard.status === 'needs_revision'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {currentCard.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted inline-flex items-center gap-1 shrink-0">
                    <RotateCw className="w-3.5 h-3.5" />
                    {flipped ? 'Back (Answer)' : 'Front (Click to flip)'}
                  </span>
                </div>

                <div className="my-8 text-center w-full">
                  <p className="text-lg sm:text-xl font-bold text-text leading-relaxed whitespace-pre-wrap">
                    {flipped ? currentCard.back : currentCard.front}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-muted w-full">
                  <span>{currentCard.subject}</span>
                  {currentCard.sourcePage && <span>Source: Page {currentCard.sourcePage}</span>}
                </div>
              </button>

              {/* Controls */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={ChevronLeft}
                    onClick={() => {
                      setFlipped(false);
                      setCardIndex((prev) => (prev - 1 + deck.length) % deck.length);
                    }}
                  >
                    Prev
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={ChevronRight}
                    onClick={() => {
                      setFlipped(false);
                      setCardIndex((prev) => (prev + 1) % deck.length);
                    }}
                  >
                    Next
                  </Button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-warning/40 text-warning hover:bg-warning/10"
                    icon={RefreshCw}
                    isLoading={reviewMutation.isPending}
                    onClick={() =>
                      reviewMutation.mutate({
                        id: currentCard._id,
                        result: 'needs_revision',
                      })
                    }
                  >
                    Review again
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    icon={CheckCircle2}
                    isLoading={reviewMutation.isPending}
                    onClick={() =>
                      reviewMutation.mutate({
                        id: currentCard._id,
                        result: 'known',
                      })
                    }
                  >
                    Know it
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Saved Cards Overview */}
          <div className="pt-5">
            <h3 className="text-base font-bold text-text mb-3">
              Saved flashcards ({deck.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {deck.map((c, idx) => (
                <Card key={c._id} padding="sm" className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="purple">{c.topic}</Badge>
                      <button
                        onClick={() => deleteMutation.mutate(c._id)}
                        className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors duration-150"
                        aria-label="Delete flashcard"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p
                      onClick={() => {
                        setCardIndex(idx);
                        setFlipped(false);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-sm font-semibold text-text mt-2 line-clamp-2 cursor-pointer hover:text-primary"
                    >
                      {c.front}
                    </p>
                  </div>
                  <p className="text-xs text-muted mt-3">
                    Next review: {new Date(c.nextReviewAt).toLocaleDateString()}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
