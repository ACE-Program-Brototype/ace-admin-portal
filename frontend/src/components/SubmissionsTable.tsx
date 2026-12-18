import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateEnquiryCallStatus } from '../api/submissions';
import { ContactSubmission, CallStatus } from '../types';
import { getStatusConfig } from '../utils/statusUtils';
import { Inbox, Calendar, Eye, Phone, Clock } from 'lucide-react';

const CALL_STATUS_OPTIONS: CallStatus[] = [
  'Connect',
  'Not Connect',
  'Follow up Required'
];

const getCallStatusClasses = (callStatus?: CallStatus | ''): string => {
  switch (callStatus) {
    case 'Connect':
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25';
    case 'Not Connect':
      return 'bg-rose-500/10 text-rose-400 border-rose-500/25';
    case 'Follow up Required':
      return 'bg-amber-500/10 text-amber-400 border-amber-500/25';
    default:
      return 'bg-zinc-800/80 text-zinc-400 border-zinc-700/60';
  }
};

const CallStatusSelect = ({ submission }: { submission: ContactSubmission }) => {
  const queryClient = useQueryClient();
  const { mutate, isPending, isError, variables } = useMutation({
    mutationFn: (value: CallStatus) => updateEnquiryCallStatus(submission._id, value),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['submission', updated._id], updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['submissions'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] })
      ]);
    }
  });

  const currentCallStatus = isPending ? variables : submission.callStatus ?? '';

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[11px] text-zinc-500 whitespace-nowrap">{isPending ? 'Saving…' : 'Call:'}</span>
        <select
          value={currentCallStatus}
          disabled={isPending}
          aria-busy={isPending}
          onChange={(event) => mutate(event.target.value as CallStatus)}
          aria-label={`Call status for ${submission.name}`}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition cursor-pointer disabled:cursor-wait disabled:opacity-70 focus:outline-none focus:ring-1 focus:ring-zinc-500 ${getCallStatusClasses(currentCallStatus)}`}
        >
          <option value="" disabled className="bg-zinc-900 text-zinc-400">
            Select...
          </option>
          {CALL_STATUS_OPTIONS.map((option) => (
            <option key={option} value={option} className="bg-zinc-900 text-zinc-100">
              {option}
            </option>
          ))}
        </select>
      </div>
      {isError && (
        <p role="alert" className="mt-1 text-xs text-rose-400">
          Could not save call status. Try again.
        </p>
      )}
    </div>
  );
};

interface SubmissionsTableProps {
  submissions: ContactSubmission[];
  isLoading: boolean;
  onSelectSubmission: (submission: ContactSubmission) => void;
  onUpdateStatus?: (submission: ContactSubmission) => void;
  sort?: string;
  onSortChange?: (newSort: string) => void;
}

export const SubmissionsTable: React.FC<SubmissionsTableProps> = ({
  submissions,
  isLoading,
  onSelectSubmission,
  onUpdateStatus
}) => {
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);
    } catch {
      return dateString;
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 space-y-4 animate-pulse"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="h-4 bg-zinc-800 rounded w-1/2"></div>
              <div className="h-5 bg-zinc-800 rounded-full w-20"></div>
            </div>
            <div className="space-y-2.5">
              <div className="h-3.5 bg-zinc-800 rounded w-2/5"></div>
              <div className="h-3.5 bg-zinc-800 rounded w-1/3"></div>
              <div className="h-3.5 bg-zinc-800 rounded w-3/5"></div>
            </div>
            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
              <div className="h-6 bg-zinc-800 rounded-full w-28"></div>
              <div className="h-7 bg-zinc-800 rounded-lg w-7"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (submissions.length === 0) {
    return (
      <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl p-12 text-center">
        <div className="w-10 h-10 rounded-lg bg-zinc-800 text-zinc-400 flex items-center justify-center mx-auto mb-3">
          <Inbox className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-medium text-zinc-200">No submissions found</h3>
        <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
          No inquiries matching the current criteria.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {submissions.map((sub) => {
        const cfg = getStatusConfig(sub.status);

        return (
          <div
            key={sub._id}
            className="bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700/80 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors shadow-sm"
          >
            {/* Card Header: Name & Lifecycle Status */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-zinc-100 truncate" title={sub.name}>
                  {sub.name}
                </h3>
                <div className="mt-1 flex items-center space-x-1.5 text-zinc-300 font-mono text-xs">
                  <Phone className="w-3.5 h-3.5 text-zinc-500 flex-shrink-0" />
                  <span>{sub.phone}</span>
                </div>
              </div>

              {onUpdateStatus ? (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(sub)}
                  className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition hover:opacity-80 cursor-pointer flex-shrink-0 ${cfg.badgeClass}`}
                  title="Click to change status"
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
                  <span>{cfg.label}</span>
                </button>
              ) : (
                <span
                  className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border flex-shrink-0 ${cfg.badgeClass}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
                  <span>{cfg.label}</span>
                </span>
              )}
            </div>

            {/* Card Body: Batch, Submitted Date & Optional Scheduled Date */}
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] text-zinc-500">Batch</span>
                {sub.batchNumber ? (
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-zinc-800 text-zinc-200 border border-zinc-700/60">
                    {sub.batchNumber}
                  </span>
                ) : (
                  <span className="text-zinc-600 font-mono text-xs">—</span>
                )}
              </div>

              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] text-zinc-500 flex items-center space-x-1">
                  <Clock className="w-3 h-3 text-zinc-500" />
                  <span>Submitted</span>
                </span>
                <span className="font-mono text-[11px] text-zinc-300">
                  {formatDate(sub.createdAt)}
                </span>
              </div>

              {sub.status === 'SCHEDULED' && sub.scheduledAt && (
                <div className="flex items-center justify-between text-[11px] text-purple-300 font-mono pt-1">
                  <span className="flex items-center space-x-1 text-purple-400">
                    <Calendar className="w-3 h-3 flex-shrink-0" />
                    <span>Scheduled</span>
                  </span>
                  <span>{formatDate(sub.scheduledAt)}</span>
                </div>
              )}
            </div>

            {/* Card Footer: Call Status Dropdown & View Details Button */}
            <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
              <CallStatusSelect submission={sub} />

              <button
                type="button"
                onClick={() => onSelectSubmission(sub)}
                className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-400 hover:text-white transition cursor-pointer inline-flex items-center justify-center border border-zinc-700/40 flex-shrink-0"
                title="View Details"
                aria-label="View Details"
              >
                <Eye className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
