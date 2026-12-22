import { formatSubmissionTime } from '../utils/submissionDates';
import React from 'react';
import { ContactSubmission } from '../types';
import { getStatusConfig } from '../utils/statusUtils';
import { Inbox, Calendar, Phone, Clock } from 'lucide-react';

interface SubmissionsTableProps {
  submissions: ContactSubmission[];
  isLoading: boolean;
  onSelectSubmission: (submission: ContactSubmission) => void;
  sort?: string;
  onSortChange?: (newSort: string) => void;
  gridClassName?: string;
}

export const SubmissionsTable: React.FC<SubmissionsTableProps> = ({
  submissions,
  isLoading,
  onSelectSubmission,
  gridClassName = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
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
      <div className={`grid ${gridClassName} gap-4`}>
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
    <div className={`grid ${gridClassName} gap-4`}>
      {submissions.map((sub) => {
        const cfg = getStatusConfig(sub.status);

        return (
          <div
            key={sub._id}
            onClick={() => onSelectSubmission(sub)}
            className="bg-zinc-900/50 border border-zinc-800 hover:border-zinc-700/80 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors shadow-sm cursor-pointer"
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

              <span
                className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border flex-shrink-0 ${cfg.badgeClass}`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotClass}`} />
                <span>{cfg.label}</span>
              </span>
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
                  {formatSubmissionTime(sub.createdAt)}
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
          </div>
        );
      })}
    </div>
  );
};
