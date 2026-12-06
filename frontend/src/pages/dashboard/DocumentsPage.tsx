import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Upload,
  FileText,
  Search,
  Trash2,
  Edit3,
  Eye,
  Bot,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
} from 'lucide-react';
import { api, extractApiError } from '../../services/api';
import { StudyDocument } from '../../types';
import { PageHeader } from '../../components/common/StatAndChart';
import { Card, Button, Badge } from '../../components/common/UI';
import {
  LoadingSkeleton,
  EmptyState,
  ErrorState,
  ConfirmationDialog,
} from '../../components/common/Feedback';
import { useToast } from '../../components/common/Toast';

interface ChunkPreview {
  _id: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
}

export const DocumentsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Upload state
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadSubject, setUploadSubject] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Modals / Drawers
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<StudyDocument | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<StudyDocument | null>(null);

  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { showToast } = useToast();

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ['documents', searchQuery, subjectFilter, statusFilter],
    queryFn: async () => {
      const res = await api.get<{ documents: StudyDocument[] }>('/documents', {
        params: {
          q: searchQuery || undefined,
          subject: subjectFilter !== 'all' ? subjectFilter : undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined,
        },
      });
      return res.data.documents;
    },
  });

  const { data: previewData, isLoading: isLoadingPreview } = useQuery({
    queryKey: ['document-detail', previewDocId],
    enabled: Boolean(previewDocId),
    queryFn: async () => {
      const res = await api.get<{ document: StudyDocument; previewChunks: ChunkPreview[] }>(
        `/documents/${previewDocId}`
      );
      return res.data;
    },
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('Select a PDF file first.');
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', uploadTitle.trim() || selectedFile.name.replace(/\.pdf$/i, ''));
      formData.append('subject', uploadSubject.trim() || 'General');
      const res = await api.post<{ document: StudyDocument }>('/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data.document;
    },
    onSuccess: (doc) => {
      showToast(`"${doc.title}" uploaded and indexed (${doc.pageCount} pages).`, 'success');
      setSelectedFile(null);
      setUploadTitle('');
      setUploadSubject('');
      setUploadError('');
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
    },
    onError: (err) => {
      setUploadError(extractApiError(err).message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editingDoc) return;
      await api.patch(`/documents/${editingDoc._id}`, {
        title: editTitle.trim(),
        subject: editSubject.trim(),
      });
    },
    onSuccess: () => {
      showToast('Document updated.', 'success');
      setEditingDoc(null);
      queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/documents/${id}`);
    },
    onSuccess: () => {
      showToast('Document removed from library.', 'success');
      setDeleteTarget(null);
      if (previewDocId === deleteTarget?._id) setPreviewDocId(null);
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['learning-overview'] });
    },
    onError: (err) => {
      showToast(extractApiError(err).message, 'error');
    },
  });

  const handleFilePick = (file: File | undefined) => {
    setUploadError('');
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const allowedExt = ['.pdf', '.docx', '.pptx', '.txt', '.md'];
    if (lowerName.endsWith('.doc') || lowerName.endsWith('.ppt')) {
      setUploadError(
        'Legacy binary .doc/.ppt files are not supported. Please save as .docx, .pptx, or .pdf.'
      );
      return;
    }
    if (!allowedExt.some((ext) => lowerName.endsWith(ext))) {
      setUploadError('Supported formats: PDF (.pdf), Word (.docx), PowerPoint (.pptx), Text (.txt), and Markdown (.md).');
      return;
    }
    if (file.size === 0) {
      setUploadError('Selected file is empty.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds the 15 MB limit.');
      return;
    }
    setSelectedFile(file);
    if (!uploadTitle) {
      setUploadTitle(file.name.replace(/\.(pdf|docx|pptx|txt|md)$/i, ''));
    }
  };

  const subjects = Array.from(new Set(documents.map((d) => d.subject))).filter(Boolean);

  const statusBadge = (status: StudyDocument['status']) => {
    switch (status) {
      case 'ready':
        return (
          <Badge variant="success" className="gap-1">
            <CheckCircle2 className="w-3 h-3" /> Ready
          </Badge>
        );
      case 'processing':
      case 'uploading':
        return (
          <Badge variant="purple" className="gap-1">
            <Clock className="w-3 h-3" /> Processing
          </Badge>
        );
      case 'failed':
        return (
          <Badge variant="danger" className="gap-1">
            <AlertCircle className="w-3 h-3" /> Failed
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Document Library"
        description="Upload PDFs, PowerPoint slides (.pptx), Word docs (.docx), or text notes (.txt/.md) to power your AI Tutor and adaptive quizzes."
      />

      {/* Drag & Drop Upload Card */}
      <Card>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            handleFilePick(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-2xl border-2 border-dashed p-5 transition-colors duration-150 ${
            dragActive
              ? 'border-primary bg-primary-soft/50'
              : 'border-border bg-soft/60 hover:border-primary/50'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.pptx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/markdown"
            className="hidden"
            onChange={(e) => handleFilePick(e.target.files?.[0])}
          />

          <div className="flex flex-col lg:flex-row lg:items-center gap-5">
            <div className="flex items-center gap-4 flex-1">
              <div className="w-12 h-12 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-text">
                  {selectedFile ? selectedFile.name : 'Drop your study document here'}
                </h3>
                <p className="text-xs sm:text-sm text-muted mt-0.5">
                  {selectedFile
                    ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB · Ready to extract pages & topics`
                    : 'Supports PDF, PPTX, DOCX, TXT, and MD up to 15 MB. Pages/slides and topics are extracted automatically.'}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="text"
                placeholder="Document title"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 text-sm rounded-xl border border-border bg-card text-text placeholder:text-muted focus:outline-none focus:border-primary"
              />
              <input
                type="text"
                placeholder="Subject (e.g. Data Structures)"
                value={uploadSubject}
                onChange={(e) => setUploadSubject(e.target.value)}
                className="min-h-[40px] px-3.5 py-2 text-sm rounded-xl border border-border bg-card text-text placeholder:text-muted focus:outline-none focus:border-primary"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose File
              </Button>
              {selectedFile && (
                <Button
                  type="button"
                  onClick={() => uploadMutation.mutate()}
                  isLoading={uploadMutation.isPending}
                >
                  Upload & Index
                </Button>
              )}
            </div>
          </div>

          {uploadError && (
            <div className="mt-4 p-3 rounded-xl bg-danger/10 border border-danger/30 text-xs sm:text-sm text-danger">
              {uploadError}
            </div>
          )}
        </div>
      </Card>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by document title, subject, or extracted topic..."
            className="w-full min-h-[42px] pl-10 pr-4 py-2 text-sm bg-card border border-border rounded-xl text-text placeholder:text-muted focus:outline-none focus:border-primary"
          />
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="min-h-[42px] px-3.5 py-2 text-sm bg-card border border-border rounded-xl text-text focus:outline-none focus:border-primary"
        >
          <option value="all">All Subjects</option>
          {subjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[42px] px-3.5 py-2 text-sm bg-card border border-border rounded-xl text-text focus:outline-none focus:border-primary"
        >
          <option value="all">All Statuses</option>
          <option value="ready">Ready</option>
          <option value="processing">Processing</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Document Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <Card key={n}>
              <LoadingSkeleton lines={4} />
            </Card>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={extractApiError(error).message} onRetry={() => refetch()} />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No study documents yet"
          description="Upload your first lecture PDF or textbook chapter above to extract topics, chat with the AI Tutor, and generate adaptive quizzes."
          actionLabel="Select a PDF to Upload"
          onAction={() => fileInputRef.current?.click()}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <Card
              key={doc._id}
              className="flex flex-col justify-between transition-colors duration-150"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  {statusBadge(doc.status)}
                </div>

                <h3 className="text-base font-bold text-text mt-3 line-clamp-2">
                  {doc.title}
                </h3>
                <p className="text-xs text-muted mt-1">
                  {doc.subject} · {doc.pageCount || 0} pages ·{' '}
                  {new Date(doc.createdAt).toLocaleDateString()}
                </p>

                {doc.extractedTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {doc.extractedTopics.slice(0, 4).map((t) => (
                      <span
                        key={t}
                        className="px-2.5 py-0.5 rounded-full bg-soft text-text text-xs font-medium border border-border"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}

                {doc.status === 'failed' && doc.errorMessage && (
                  <p className="mt-3 text-xs text-danger bg-danger/10 p-2.5 rounded-xl">
                    {doc.errorMessage}
                  </p>
                )}
              </div>

              <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPreviewDocId(doc._id)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-primary transition-colors duration-150"
                    title="Inspect extracted text & topics"
                    aria-label="Inspect document"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => {
                      setEditingDoc(doc);
                      setEditTitle(doc.title);
                      setEditSubject(doc.subject);
                    }}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-soft hover:text-primary transition-colors duration-150"
                    title="Rename or edit subject"
                    aria-label="Edit document"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(doc)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-danger/10 hover:text-danger transition-colors duration-150"
                    title="Delete document"
                    aria-label="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {doc.status === 'ready' && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Bot}
                      onClick={() => navigate(`/ai-tutor?doc=${doc._id}`)}
                    >
                      Tutor
                    </Button>
                    <Button
                      size="sm"
                      icon={ClipboardCheck}
                      onClick={() => navigate(`/quizzes?doc=${doc._id}`)}
                    >
                      Quiz
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Drawer / Modal */}
      {previewDocId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop">
          <div className="bg-card rounded-[20px] border border-border shadow-card max-w-2xl w-full max-h-[85vh] flex flex-col">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-text">
                  {previewData?.document.title || 'Loading document...'}
                </h3>
                {previewData && (
                  <p className="text-xs text-muted mt-0.5">
                    {previewData.document.subject} · {previewData.document.pageCount} pages ·{' '}
                    {previewData.document.chunkCount || 0} indexed chunks
                  </p>
                )}
              </div>
              <button
                onClick={() => setPreviewDocId(null)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-muted hover:bg-soft"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {isLoadingPreview ? (
                <LoadingSkeleton lines={6} />
              ) : previewData ? (
                <>
                  <div>
                    <p className="text-xs font-semibold text-muted mb-2">
                      Extracted topics
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {previewData.document.extractedTopics.map((topic) => (
                        <Badge key={topic} variant="purple">
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted mb-2">
                      Extracted page excerpts
                    </p>
                    <div className="space-y-3">
                      {previewData.previewChunks.map((chunk) => (
                        <div
                          key={chunk._id}
                          className="p-3.5 rounded-xl bg-soft border border-border text-xs text-text"
                        >
                          <span className="inline-block font-semibold text-primary mb-1">
                            Page {chunk.pageNumber} · Chunk #{chunk.chunkIndex + 1}
                          </span>
                          <p className="leading-relaxed text-muted">{chunk.content}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Rename / Subject Edit Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop">
          <div className="bg-card rounded-[20px] border border-border shadow-card max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-text mb-4">Edit Document Details</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Subject</label>
                <input
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl border border-border bg-soft text-sm text-text focus:outline-none focus:bg-card focus:border-primary"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditingDoc(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => updateMutation.mutate()}
                isLoading={updateMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Study Document"
        message={`Are you sure you want to permanently delete "${deleteTarget?.title}" and all indexed page chunks?`}
        confirmLabel="Delete Document"
        isLoading={deleteMutation.isPending}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
