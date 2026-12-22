import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, ArrowRight, Calendar, CheckCircle2, Loader2, Video, X } from 'lucide-react';
import { EnquiryLifecycleStatus, UpdateEnquiryStatusPayload } from '../types';
import { getStatusConfig } from '../utils/statusUtils';

interface ConfirmStatusUpdateModalProps {
  isOpen: boolean;
  candidateName: string;
  currentStatus: EnquiryLifecycleStatus;
  payload: UpdateEnquiryStatusPayload | null;
  isPending: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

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

export const ConfirmStatusUpdateModal: React.FC<ConfirmStatusUpdateModalProps> = ({
  isOpen,
  candidateName,
  currentStatus,
  payload,
  isPending,
  errorMessage,
  onCancel,
  onConfirm
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isPending) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isPending, onCancel]);

  if (!isOpen || !payload) return null;

  const currentCfg = getStatusConfig(currentStatus);
  const targetCfg = getStatusConfig(payload.status);
  const isStatusChanged = payload.status !== currentStatus;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => {
        if (!isPending) onCancel();
      }}
    >
      <div
        className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  {isStatusChanged ? 'Confirm Status Update' : 'Confirm Evaluation Update'}
                </h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Review changes for <span className="text-zinc-200 font-medium">{candidateName}</span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition cursor-pointer disabled:opacity-50"
              aria-label="Close confirmation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-zinc-400">Status</span>
              {isStatusChanged ? (
                <div className="flex items-center space-x-2">
                  <span
                    className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${currentCfg.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${currentCfg.dotClass}`} />
                    <span>{currentCfg.label}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-500" />
                  <span
                    className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${targetCfg.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${targetCfg.dotClass}`} />
                    <span>{targetCfg.label}</span>
                  </span>
                </div>
              ) : (
                <span
                  className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${targetCfg.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${targetCfg.dotClass}`} />
                  <span>{targetCfg.label} (Unchanged)</span>
                </span>
              )}
            </div>

            {payload.scheduledAt && (
              <div className="pt-2.5 border-t border-zinc-800/80 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400 flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-purple-400" />
                    <span>Session</span>
                  </span>
                  <span className="font-mono text-purple-300">{formatDateTime(payload.scheduledAt)}</span>
                </div>
                {payload.meetLink && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 flex items-center space-x-1">
                      <Video className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Meeting Link</span>
                    </span>
                    <span className="text-zinc-200 truncate max-w-[220px]" title={payload.meetLink}>
                      {payload.meetLink}
                    </span>
                  </div>
                )}
              </div>
            )}

            {payload.feedback && (
              <div className="pt-2.5 border-t border-zinc-800/80 space-y-1">
                <span className="text-zinc-400 block">Evaluation Feedback</span>
                <p className="text-zinc-200 whitespace-pre-wrap leading-relaxed bg-zinc-900/80 border border-zinc-800 rounded-lg p-2">
                  {payload.feedback}
                </p>
              </div>
            )}

            {payload.notes && (
              <div className="pt-2.5 border-t border-zinc-800/80 space-y-1">
                <span className="text-zinc-400 block">Internal Note</span>
                <p className="text-zinc-300 whitespace-pre-wrap leading-relaxed bg-zinc-900/80 border border-zinc-800 rounded-lg p-2">
                  {payload.notes}
                </p>
              </div>
            )}
          </div>

          {errorMessage && (
            <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex items-center justify-end space-x-2 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={isPending}
              className="px-3.5 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isPending}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-white text-zinc-950 transition cursor-pointer disabled:opacity-50"
            >
              {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isPending ? 'Submitting...' : 'Confirm & Submit'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
