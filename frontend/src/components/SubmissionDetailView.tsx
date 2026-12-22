import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateEnquiryStatus } from '../api/submissions';
import {
  ContactSubmission,
  EnquiryLifecycleStatus,
  UpdateEnquiryStatusPayload
} from '../types';
import {
  ALL_ENQUIRY_STATUSES,
  VALID_STATUS_TRANSITIONS,
  getStatusConfig
} from '../utils/statusUtils';
import { ConfirmStatusUpdateModal } from './ConfirmStatusUpdateModal';
import {
  ArrowLeft,
  Calendar,
  Video,
  ExternalLink,
  FileText,
  AlertCircle,
  ChevronDown,
  Edit3
} from 'lucide-react';

interface SubmissionDetailViewProps {
  submission: ContactSubmission;
  onBack: () => void;
  onStatusUpdated: (updated: ContactSubmission) => void;
}

const getDefaultScheduledAt = (existing?: string | null): string => {
  if (existing) {
    const d = new Date(existing);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(10, 0, 0, 0);
  return new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

const formatDateTime = (dateString?: string | null): string => {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
};

export const SubmissionDetailView: React.FC<SubmissionDetailViewProps> = ({
  submission,
  onBack,
  onStatusUpdated
}) => {
  const queryClient = useQueryClient();

  const currentStatus = (submission.status || 'ENQUIRED') as EnquiryLifecycleStatus;
  const statusCfg = getStatusConfig(currentStatus);
  const allowedNextStatuses = VALID_STATUS_TRANSITIONS[currentStatus] || [];
  const availableStatusOptions = ALL_ENQUIRY_STATUSES.filter(
    (target) => target === currentStatus || allowedNextStatuses.includes(target)
  );
  const isStudent = submission.isBrototypeStudent === 'yes';

  const getInitialFeedback = (status: EnquiryLifecycleStatus, existingFeedback?: string): string =>
    status === 'SELECTED' || status === 'REJECTED' ? existingFeedback || '' : '';

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [selectedTargetStatus, setSelectedTargetStatus] = useState<EnquiryLifecycleStatus>(currentStatus);
  const [scheduledAt, setScheduledAt] = useState<string>(() => getDefaultScheduledAt(submission.scheduledAt));
  const [meetLink, setMeetLink] = useState<string>(submission.meetLink || '');
  const [feedback, setFeedback] = useState<string>(() =>
    getInitialFeedback(currentStatus, submission.feedback)
  );
  const [notes, setNotes] = useState<string>('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingPayload, setPendingPayload] = useState<UpdateEnquiryStatusPayload | null>(null);

  const resetDraftFields = () => {
    setSelectedTargetStatus(currentStatus);
    setScheduledAt(getDefaultScheduledAt(submission.scheduledAt));
    setMeetLink(submission.meetLink || '');
    setFeedback(getInitialFeedback(currentStatus, submission.feedback));
    setNotes('');
    setFeedbackError(null);
    setErrorMessage(null);
  };

  useEffect(() => {
    setIsEditing(false);
    setPendingPayload(null);
    setSelectedTargetStatus(currentStatus);
    setScheduledAt(getDefaultScheduledAt(submission.scheduledAt));
    setMeetLink(submission.meetLink || '');
    setFeedback(getInitialFeedback(currentStatus, submission.feedback));
    setNotes('');
    setFeedbackError(null);
    setErrorMessage(null);
  }, [submission._id, submission.scheduledAt, submission.meetLink, submission.feedback, currentStatus]);

  const mutation = useMutation({
    mutationFn: (payload: UpdateEnquiryStatusPayload) =>
      updateEnquiryStatus(submission._id, payload),
    onSuccess: (updatedData) => {
      setPendingPayload(null);
      setIsEditing(false);
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['submission', submission._id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      onStatusUpdated(updatedData);
    },
    onError: (err: unknown) => {
      let msg = 'Failed to update enquiry status. Please verify your inputs.';
      if (axios.isAxiosError<{ message?: string }>(err)) {
        msg = err.response?.data?.message || err.message || msg;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      setErrorMessage(msg);
    }
  });

  const existingLocalScheduledAt = submission.scheduledAt
    ? getDefaultScheduledAt(submission.scheduledAt)
    : '';
  const hasScheduleChanges =
    selectedTargetStatus === 'SCHEDULED' &&
    (scheduledAt !== existingLocalScheduledAt || meetLink.trim() !== (submission.meetLink || ''));
  const hasFeedbackChanges =
    (selectedTargetStatus === 'SELECTED' || selectedTargetStatus === 'REJECTED') &&
    feedback.trim() !== (submission.feedback || '');
  const hasChanges =
    selectedTargetStatus !== currentStatus ||
    hasScheduleChanges ||
    hasFeedbackChanges ||
    notes.trim().length > 0;

  const handleStartEditing = () => {
    resetDraftFields();
    setIsEditing(true);
  };

  const handleCancelEditing = () => {
    resetDraftFields();
    setPendingPayload(null);
    setIsEditing(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setErrorMessage(null);

    if (!selectedTargetStatus) {
      setErrorMessage('Please select a status.');
      return;
    }

    if (!hasChanges) {
      setErrorMessage(
        'No changes detected. Please select a different status or update evaluation details.'
      );
      return;
    }

    if (selectedTargetStatus === 'SCHEDULED' && !scheduledAt) {
      setErrorMessage('Please select a date and time for the session.');
      return;
    }

    if ((selectedTargetStatus === 'SELECTED' || selectedTargetStatus === 'REJECTED') && !feedback.trim()) {
      setFeedbackError(`Feedback is required when changing status to ${selectedTargetStatus}.`);
      return;
    }

    if (selectedTargetStatus !== currentStatus && !allowedNextStatuses.includes(selectedTargetStatus)) {
      setErrorMessage(
        `Invalid status transition from "${statusCfg.label}" to "${getStatusConfig(selectedTargetStatus).label}".`
      );
      return;
    }

    const payload: UpdateEnquiryStatusPayload = {
      status: selectedTargetStatus
    };

    if (selectedTargetStatus === 'SCHEDULED') {
      payload.scheduledAt = new Date(scheduledAt).toISOString();
      payload.meetLink = meetLink.trim();
    }

    if (
      (selectedTargetStatus === 'SELECTED' || selectedTargetStatus === 'REJECTED') &&
      feedback.trim()
    ) {
      payload.feedback = feedback.trim();
    }

    if (notes.trim()) {
      payload.notes = notes.trim();
    }

    setPendingPayload(payload);
  };

  const getFullHistory = () => {
    const list = [...(submission.statusHistory || [])];
    if (list.length === 0) {
      list.push({
        status: submission.status || 'ENQUIRED',
        previousStatus: null,
        changedByName: 'Candidate (Form Submission)',
        changedAt: submission.createdAt,
        notes: submission.message || 'Initial contact enquiry submitted'
      });
    }
    return list.reverse();
  };

  const historyList = getFullHistory();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-800">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 hover:text-zinc-300 text-xs font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Enquiries</span>
          </button>

          <h1 className="text-base sm:text-lg font-semibold text-zinc-100">{submission.name}</h1>

          <span
            className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusCfg.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dotClass}`} />
            <span>{statusCfg.label}</span>
          </span>
        </div>
      </div>

      {/* Main Content: Read-Only Details + Editable Status Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Read-Only Candidate Details & History */}
        <div className="lg:col-span-2 space-y-4 text-xs">
          {/* Key Details Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl">
            <div>
              <span className="text-zinc-500 block text-[11px] mb-0.5">Phone Number</span>
              <span className="font-mono text-zinc-200">{submission.phone}</span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[11px] mb-0.5">Email</span>
              <span className="text-zinc-200 truncate block" title={submission.email}>
                {submission.email}
              </span>
            </div>
            <div>
              <span className="text-zinc-500 block text-[11px] mb-0.5">Applicant Type</span>
              <span className="text-zinc-200 font-medium">
                {isStudent ? 'Brototype Student' : 'General'}
              </span>
            </div>
            {isStudent && submission.batchNumber && (
              <div>
                <span className="text-zinc-500 block text-[11px] mb-0.5">Batch</span>
                <span className="font-mono text-zinc-200">{submission.batchNumber}</span>
              </div>
            )}
            {submission.domain && (
              <div>
                <span className="text-zinc-500 block text-[11px] mb-0.5">Domain</span>
                <span className="text-zinc-200">{submission.domain}</span>
              </div>
            )}
            <div>
              <span className="text-zinc-500 block text-[11px] mb-0.5">Submitted Date</span>
              <span className="font-mono text-zinc-300">{formatDateTime(submission.createdAt)}</span>
            </div>
          </div>

          {/* Active Schedule Session (if scheduled) */}
          {submission.scheduledAt && (
            <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-200 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-purple-300 flex items-center space-x-1.5">
                  <Calendar className="w-4 h-4 text-purple-400" />
                  <span>Scheduled Session</span>
                </span>
                <span className="font-mono text-xs text-purple-300 font-medium">
                  {formatDateTime(submission.scheduledAt)}
                </span>
              </div>
              {submission.meetLink && (
                <div className="flex items-center space-x-2 pt-1.5 border-t border-purple-500/20 text-xs">
                  <Video className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                  <span className="text-zinc-400">Meeting:</span>
                  <a
                    href={submission.meetLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-purple-300 hover:text-purple-100 underline truncate inline-flex items-center space-x-1"
                  >
                    <span className="truncate max-w-sm">{submission.meetLink}</span>
                    <ExternalLink className="w-3 h-3 flex-shrink-0" />
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Decision Feedback (if provided for a decision/onboarded state) */}
          {submission.feedback &&
            (currentStatus === 'SELECTED' ||
              currentStatus === 'REJECTED' ||
              currentStatus === 'ONBOARDED') && (
            <div
              className={`p-4 rounded-xl border space-y-1 ${
                currentStatus === 'SELECTED' || currentStatus === 'ONBOARDED'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'
                  : currentStatus === 'REJECTED'
                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-200'
                  : 'bg-zinc-900/60 border-zinc-800 text-zinc-300'
              }`}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 block">
                Evaluation Feedback
              </span>
              <p className="leading-relaxed whitespace-pre-wrap text-xs text-zinc-200">
                {submission.feedback}
              </p>
            </div>
          )}

          {/* Candidate Message (if provided) */}
          {submission.message && (
            <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-1">
              <span className="text-zinc-500 block text-[11px]">Message</span>
              <p className="text-zinc-300 leading-relaxed whitespace-pre-wrap">
                {submission.message}
              </p>
            </div>
          )}

          {/* Enquiry History — Visual Timeline */}
          <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-xl space-y-4">
            <h3 className="text-xs font-semibold text-zinc-200">Enquiry History</h3>

            <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-zinc-800">
              {historyList.map((item, index) => {
                const cfg = getStatusConfig(item.status);
                const itemFeedback = item.feedback?.trim();
                const itemNotes = item.notes?.trim();

                return (
                  <div key={item._id || index} className="relative">
                    <span
                      className={`absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-zinc-900 ${cfg.dotClass}`}
                    />

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${cfg.badgeClass}`}
                        >
                          <span>{cfg.label}</span>
                        </span>
                        <span className="text-[11px] text-zinc-500 font-mono">
                          {formatDateTime(item.changedAt)}
                        </span>
                      </div>

                      <div className="text-[11px] text-zinc-400">
                        Updated by{' '}
                        <span className="text-zinc-200 font-medium">
                          {item.changedByName || 'Admin'}
                        </span>
                      </div>

                      {item.scheduledAt && (
                        <div className="text-[11px] text-purple-300 flex items-center space-x-1.5 pt-0.5">
                          <Calendar className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
                          <span>Scheduled: {formatDateTime(item.scheduledAt)}</span>
                          {item.meetLink && (
                            <a
                              href={item.meetLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-purple-400 hover:underline ml-1 inline-flex items-center space-x-0.5"
                            >
                              <span>Meet Link</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      )}

                      {itemFeedback && (
                        <p className="mt-1 p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80 text-[11px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {itemNotes && (
                            <span className="text-zinc-400 font-medium mr-1">Feedback:</span>
                          )}
                          {itemFeedback}
                        </p>
                      )}

                      {itemNotes && (
                        <p className="mt-1 p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/80 text-[11px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
                          {itemFeedback && (
                            <span className="text-zinc-400 font-medium mr-1">Note:</span>
                          )}
                          {itemNotes}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Read-Only / Editable Status & Evaluation Panel */}
        <div className="lg:col-span-1 bg-zinc-900/60 border border-zinc-800 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-semibold text-zinc-100">
              {isEditing ? 'Update Status & Evaluation' : 'Status & Evaluation'}
            </h2>
            {!isEditing && (
              <button
                type="button"
                onClick={handleStartEditing}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-white text-zinc-950 transition cursor-pointer shadow-xs"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Update</span>
              </button>
            )}
          </div>

          {!isEditing ? (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2">
                <span className="text-[11px] font-medium text-zinc-400 block">Current Status</span>
                <div className="flex items-center">
                  <span
                    className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusCfg.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dotClass}`} />
                    <span>{statusCfg.label}</span>
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{statusCfg.description}</p>
              </div>

              <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-2">
                <span className="text-[11px] font-medium text-zinc-400 flex items-center space-x-1.5">
                  <Calendar className="w-3.5 h-3.5 text-purple-400" />
                  <span>Evaluation Session</span>
                </span>
                {submission.scheduledAt ? (
                  <div className="space-y-1.5">
                    <div className="font-mono text-zinc-200">
                      {formatDateTime(submission.scheduledAt)}
                    </div>
                    {submission.meetLink ? (
                      <a
                        href={submission.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-purple-300 hover:text-purple-200 underline inline-flex items-center space-x-1 break-all"
                      >
                        <Video className="w-3.5 h-3.5 flex-shrink-0 text-purple-400" />
                        <span>{submission.meetLink}</span>
                        <ExternalLink className="w-3 h-3 flex-shrink-0" />
                      </a>
                    ) : (
                      <p className="text-[11px] text-zinc-500">No meeting link provided.</p>
                    )}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500">No evaluation session scheduled yet.</p>
                )}
              </div>

              {((currentStatus === 'ONBOARDED' && submission.feedback) ||
                currentStatus === 'SELECTED' ||
                currentStatus === 'REJECTED') && (
                <div className="p-3.5 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-1.5">
                  <span className="text-[11px] font-medium text-zinc-400 flex items-center space-x-1.5">
                    <FileText className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Evaluation Feedback</span>
                  </span>
                  {submission.feedback ? (
                    <p className="text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {submission.feedback}
                    </p>
                  ) : (
                    <p className="text-[11px] text-zinc-500">No evaluation feedback recorded.</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <form noValidate onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="detail-status-select"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Status
                </label>
                <div className="relative">
                  <select
                    id="detail-status-select"
                    value={selectedTargetStatus}
                    disabled={allowedNextStatuses.length === 0}
                    onChange={(e) => {
                      const nextStatus = e.target.value as EnquiryLifecycleStatus;
                      setSelectedTargetStatus(nextStatus);
                      setFeedback(
                        nextStatus === currentStatus
                          ? getInitialFeedback(currentStatus, submission.feedback)
                          : ''
                      );
                      setFeedbackError(null);
                      setErrorMessage(null);
                    }}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-xs text-zinc-100 focus:outline-none focus:border-zinc-600 transition cursor-pointer appearance-none pr-9 disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {availableStatusOptions.map((target) => {
                      const cfg = getStatusConfig(target);
                      const isCurrent = target === currentStatus;
                      return (
                        <option key={target} value={target} className="bg-zinc-900 text-zinc-100 py-1">
                          {cfg.label} {isCurrent ? '(Current)' : ''}
                        </option>
                      );
                    })}
                  </select>
                  <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                {selectedTargetStatus && (
                  <p className="text-[11px] text-zinc-400 mt-1.5 flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${getStatusConfig(selectedTargetStatus).dotClass}`}
                    />
                    <span>{getStatusConfig(selectedTargetStatus).description}</span>
                  </p>
                )}
              </div>

              {selectedTargetStatus === 'SCHEDULED' && (
                <div className="p-3 rounded-xl bg-zinc-950/60 border border-zinc-800 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1 flex items-center space-x-1">
                      <Calendar className="w-3.5 h-3.5 text-purple-400" />
                      <span>
                        Session Date & Time <span className="text-red-400">*</span>
                      </span>
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                      className="w-full px-3 py-1.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-zinc-100 focus:outline-none focus:border-zinc-500 transition [color-scheme:dark]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1 flex items-center justify-between">
                      <span className="flex items-center space-x-1">
                        <Video className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Meeting Link</span>
                      </span>
                      <span className="text-[10px] text-zinc-500 font-normal">Optional</span>
                    </label>
                    <input
                      type="url"
                      placeholder="https://meet.google.com/..."
                      value={meetLink}
                      onChange={(e) => setMeetLink(e.target.value)}
                      className="w-full px-3 py-1.5 bg-zinc-900 border border-zinc-700 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500 transition"
                    />
                  </div>
                </div>
              )}

              {(selectedTargetStatus === 'SELECTED' || selectedTargetStatus === 'REJECTED') && (
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-zinc-300 flex items-center space-x-1">
                    <FileText className="w-3.5 h-3.5 text-zinc-400" />
                    <span>
                      Feedback <span className="text-red-400">*</span>
                    </span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder={
                      selectedTargetStatus === 'SELECTED'
                        ? 'Enter reason for selection...'
                        : 'Enter reason for rejection...'
                    }
                    value={feedback}
                    onChange={(e) => {
                      setFeedback(e.target.value);
                      if (feedbackError) setFeedbackError(null);
                    }}
                    className={`w-full px-3 py-2 bg-zinc-950 border rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none transition resize-none ${
                      feedbackError
                        ? 'border-rose-500/60 focus:border-rose-500'
                        : 'border-zinc-700 focus:border-zinc-500'
                    }`}
                  />
                  {feedbackError && (
                    <p className="text-[11px] text-rose-400 flex items-center space-x-1 pt-0.5">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{feedbackError}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <label className="block text-xs font-medium text-zinc-400 flex items-center justify-between">
                  <span>Note</span>
                  <span className="text-[10px] text-zinc-500 font-normal">Optional</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Add internal note..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-zinc-600 transition resize-none"
                />
              </div>

              {errorMessage && !pendingPayload && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelEditing}
                  disabled={mutation.isPending}
                  className="flex-1 px-3 py-2 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mutation.isPending || !selectedTargetStatus || !hasChanges}
                  className="flex-1 inline-flex items-center justify-center px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-white text-zinc-950 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
                >
                  Submit
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ConfirmStatusUpdateModal
        isOpen={!!pendingPayload}
        candidateName={submission.name}
        currentStatus={currentStatus}
        payload={pendingPayload}
        isPending={mutation.isPending}
        errorMessage={errorMessage}
        onCancel={() => {
          if (!mutation.isPending) {
            setPendingPayload(null);
            setErrorMessage(null);
          }
        }}
        onConfirm={() => {
          if (pendingPayload) {
            mutation.mutate(pendingPayload);
          }
        }}
      />
    </div>
  );
};
