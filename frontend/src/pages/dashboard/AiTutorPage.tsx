import React, { useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Send,
  Plus,
  Bot,
  User as UserIcon,
  FileText,
  Trash2,
  Sparkles,
  BookOpen,
  MessageSquare,
  Lightbulb,
  ListChecks,
  HelpCircle,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import {
  StudyDocument,
  ConversationItem,
  ChatMessageItem,
} from '../../types';
import { Button, Badge } from '../../components/common/UI';
import { LoadingSkeleton, EmptyState } from '../../components/common/Feedback';
import { AiStatusBanner } from '../../components/common/AiStatusBanner';
import { useToast } from '../../components/common/Toast';

type TutorAction =
  | 'ask'
  | 'explain_simply'
  | 'give_example'
  | 'summarize'
  | 'practice_questions'
  | 'explain_mistake';

export const AiTutorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [selectedDocId, setSelectedDocId] = useState<string>(searchParams.get('doc') || '');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [selectedAction, setSelectedAction] = useState<TutorAction>('ask');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [chatError, setChatError] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const docParam = searchParams.get('doc');
    const topicParam = searchParams.get('topic');
    if (docParam) setSelectedDocId(docParam);
    if (topicParam) {
      setInputMessage(`Explain ${topicParam} from my study materials and give an example.`);
    }
  }, [searchParams]);

  const { data: documents = [] } = useQuery({
    queryKey: ['documents', 'ready-list'],
    queryFn: async () => {
      const res = await api.get<{ documents: StudyDocument[] }>('/documents', {
        params: { status: 'ready' },
      });
      return res.data.documents;
    },
  });

  const { data: conversations = [], isLoading: isLoadingConvs } = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: async () => {
      const res = await api.get<{ conversations: ConversationItem[] }>('/ai/conversations');
      return res.data.conversations;
    },
  });

  const { data: activeConvData, isLoading: isLoadingMessages } = useQuery({
    queryKey: ['ai-conversation', activeConvId],
    enabled: Boolean(activeConvId),
    queryFn: async () => {
      const res = await api.get<{
        conversation: ConversationItem;
        messages: ChatMessageItem[];
      }>(`/ai/conversations/${activeConvId}`);
      return res.data;
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (payload: { message: string; action: TutorAction }) => {
      const res = await api.post<{
        conversation: ConversationItem;
        userMessage: ChatMessageItem;
        assistantMessage: ChatMessageItem;
      }>('/ai/chat', {
        conversationId: activeConvId || undefined,
        documentId: selectedDocId || undefined,
        message: payload.message,
        action: payload.action,
      });
      return res.data;
    },
    onSuccess: (data) => {
      setChatError('');
      setInputMessage('');
      setSelectedAction('ask');
      setActiveConvId(data.conversation._id);
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      queryClient.invalidateQueries({ queryKey: ['ai-conversation', data.conversation._id] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
    },
    onError: (err) => {
      setChatError(extractApiError(err).message);
    },
  });

  const deleteConvMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/ai/conversations/${id}`);
    },
    onSuccess: (_data, deletedId) => {
      if (activeConvId === deletedId) setActiveConvId(null);
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      showToast('Conversation deleted.', 'success');
    },
  });

  const messages = activeConvData?.messages || [];

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sendMutation.isPending]);

  const activeDoc = documents.find((d) => d._id === selectedDocId);

  const suggestedQuestions = activeDoc?.extractedTopics?.length
    ? activeDoc.extractedTopics.slice(0, 3).map(
        (t) => `Explain ${t} based on "${activeDoc.title}" and cite the relevant pages.`
      )
    : [
        'Summarize the key concepts covered in my selected document.',
        'What are the most important definitions I should know for the exam?',
        'Give me 3 practice questions from this material.',
      ];

  const actionPills: Array<{ id: TutorAction; label: string; icon: React.ElementType }> = [
    { id: 'explain_simply', label: 'Explain simply', icon: Lightbulb },
    { id: 'give_example', label: 'Give an example', icon: Sparkles },
    { id: 'summarize', label: 'Summarize concept', icon: BookOpen },
    { id: 'practice_questions', label: 'Practice questions', icon: ListChecks },
    { id: 'explain_mistake', label: 'Explain my mistake', icon: HelpCircle },
  ];

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = inputMessage.trim();
    if (!trimmed || sendMutation.isPending) return;
    sendMutation.mutate({ message: trimmed, action: selectedAction });
  };

  const renderGroundingBadge = (type?: ChatMessageItem['groundingType']) => {
    switch (type) {
      case 'document':
        return <Badge variant="success">Document-grounded</Badge>;
      case 'mixed':
        return <Badge variant="purple">Document + background</Badge>;
      case 'insufficient':
        return <Badge variant="warning">Not found in selected PDF</Badge>;
      case 'general':
        return <Badge variant="neutral">General academic context</Badge>;
      default:
        return null;
    }
  };

  const conversationListContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border flex items-center justify-between gap-2">
        <Button
          size="sm"
          className="w-full"
          icon={Plus}
          onClick={() => {
            setActiveConvId(null);
            setChatError('');
            setMobileSidebarOpen(false);
          }}
        >
          New chat
        </Button>
        {mobileSidebarOpen && (
          <button
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-soft"
            aria-label="Close conversations"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-1">
        <p className="px-2 py-1 text-xs font-semibold text-muted">
          Recent conversations
        </p>
        {isLoadingConvs ? (
          <LoadingSkeleton lines={4} className="p-2" />
        ) : conversations.length === 0 ? (
          <p className="text-xs text-muted px-2 py-4">
            No conversations yet. Select a PDF and ask your first question.
          </p>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv._id}
              onClick={() => {
                setActiveConvId(conv._id);
                if (conv.documentId) setSelectedDocId(conv.documentId);
                setMobileSidebarOpen(false);
              }}
              className={`group flex items-center justify-between gap-2 min-h-[40px] px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors duration-150 ${
                activeConvId === conv._id
                  ? 'bg-primary-soft text-primary font-semibold'
                  : 'text-text hover:bg-soft'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-75" />
                <span className="truncate">{conv.title}</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConvMutation.mutate(conv._id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-lg hover:bg-danger/10 hover:text-danger transition-colors duration-150"
                aria-label="Delete conversation"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="h-[calc(100vh-9.5rem)] min-h-[520px] flex flex-col gap-4">
      {/* Honest Configuration Alert when AI_API_KEY is missing */}
      <AiStatusBanner />

      <div className="flex-1 min-h-0 bg-card border border-border rounded-[20px] shadow-card flex overflow-hidden relative">
        {/* Desktop Conversation Sidebar */}
        <aside className="hidden lg:block w-72 border-r border-border bg-soft/50 shrink-0">
          {conversationListContent}
        </aside>

        {/* Mobile Conversation Drawer */}
        {mobileSidebarOpen && (
          <div className="absolute inset-0 z-30 flex lg:hidden">
            <div
              className="fixed inset-0 modal-backdrop"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <div className="relative w-72 max-w-[85%] bg-card h-full border-r border-border z-10">
              {conversationListContent}
            </div>
          </div>
        )}

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Chat Top Controls: Document Selector */}
          <div className="px-4 py-3 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-card">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-border text-muted hover:bg-soft"
                aria-label="Open conversations"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
              <FileText className="w-4 h-4 text-primary shrink-0" />
              <select
                value={selectedDocId}
                onChange={(e) => setSelectedDocId(e.target.value)}
                className="min-h-[40px] text-xs sm:text-sm font-medium bg-soft border border-border rounded-xl px-3 py-1.5 text-text focus:outline-none focus:border-primary max-w-[240px] sm:max-w-xs"
              >
                <option value="">All My Ready Documents</option>
                {documents.map((doc) => (
                  <option key={doc._id} value={doc._id}>
                    {doc.title} ({doc.pageCount}p)
                  </option>
                ))}
              </select>
            </div>

            {documents.length === 0 && (
              <Button size="sm" variant="secondary" onClick={() => navigate('/documents')}>
                Upload a PDF First
              </Button>
            )}
          </div>

          {/* Centered Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-soft/30">
            <div className="max-w-3xl mx-auto space-y-5">
              {isLoadingMessages ? (
                <LoadingSkeleton lines={5} />
              ) : messages.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mx-auto mb-4">
                    <Bot className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-bold text-text">
                    Document-grounded AI study tutor
                  </h3>
                  <p className="text-sm text-muted mt-1 max-w-lg mx-auto leading-relaxed">
                    Ask questions about your uploaded PDFs. Every answer references exact pages
                    from your materials—and tells you honestly if a topic isn&apos;t in your notes.
                  </p>

                  {documents.length === 0 ? (
                    <div className="mt-6">
                      <EmptyState
                        icon={FileText}
                        title="No ready PDFs found"
                        description="Upload a lecture PDF in Document Library so the AI Tutor can retrieve relevant passages and cite page numbers."
                        actionLabel="Go to Document Library"
                        onAction={() => navigate('/documents')}
                      />
                    </div>
                  ) : (
                    <div className="mt-6 grid grid-cols-1 gap-2.5 text-left">
                      <p className="text-xs font-semibold text-muted">
                        Suggested questions
                      </p>
                      {suggestedQuestions.map((q) => (
                        <button
                          key={q}
                          onClick={() => setInputMessage(q)}
                          className="min-h-[44px] p-3.5 rounded-xl bg-card border border-border hover:border-primary text-xs sm:text-sm text-text text-left transition-colors duration-150"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg._id}
                    className={`flex gap-3 ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0 mt-1">
                        <Bot className="w-4 h-4" />
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-primary text-on-primary'
                          : 'bg-card border border-border text-text'
                      }`}
                    >
                      {msg.role === 'assistant' && msg.groundingType && (
                        <div className="mb-2">{renderGroundingBadge(msg.groundingType)}</div>
                      )}

                      <div className="whitespace-pre-wrap">{msg.content}</div>

                      {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-border space-y-2">
                          <p className="text-xs font-semibold text-muted">
                            Source references
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sources.map((src, i) => (
                              <span
                                key={`${src.documentId}-${src.pageNumber}-${i}`}
                                title={src.excerpt}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft border border-border text-xs font-medium text-text"
                              >
                                <FileText className="w-3 h-3 text-primary shrink-0" />
                                Source: Page {src.pageNumber} · {src.documentTitle}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {msg.role === 'user' && (
                      <div className="w-8 h-8 rounded-xl bg-soft border border-border text-text flex items-center justify-center shrink-0 mt-1">
                        <UserIcon className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))
              )}

              {sendMutation.isPending && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-card border border-border rounded-2xl p-4 w-64">
                    <LoadingSkeleton lines={2} />
                  </div>
                </div>
              )}

              {chatError && (
                <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-xs sm:text-sm text-danger">
                  {chatError}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Fixed Bottom Input Bar */}
          <div className="p-3 sm:p-4 border-t border-border bg-card">
            <div className="max-w-3xl mx-auto space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {actionPills.map((pill) => {
                  const Icon = pill.icon;
                  const active = selectedAction === pill.id;
                  return (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setSelectedAction(active ? 'ask' : pill.id)}
                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap border transition-colors duration-150 ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-soft text-muted border-border hover:text-text'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {pill.label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="flex items-end gap-2">
                <textarea
                  rows={1}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder="Ask about your study material..."
                  className="flex-1 resize-none px-4 py-2.5 rounded-2xl bg-soft border border-border text-sm text-text placeholder:text-muted focus:outline-none focus:bg-card focus:border-primary min-h-[44px] max-h-32 transition-colors duration-150"
                />
                <Button
                  type="submit"
                  disabled={!inputMessage.trim() || sendMutation.isPending}
                  isLoading={sendMutation.isPending}
                  icon={Send}
                  className="min-h-[44px]"
                >
                  Send
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
