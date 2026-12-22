import React from 'react';
import { Calendar, Clock, ExternalLink, Phone, Video } from 'lucide-react';
import { ContactSubmission } from '../types';

interface TodaysMeetingsProps {
  meetings: ContactSubmission[];
  isLoading: boolean;
  onSelectSubmission: (submission: ContactSubmission) => void;
}

const formatMeetingTime = (dateString?: string | null): string => {
  if (!dateString) return '—';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(dateString));
  } catch {
    return dateString;
  }
};

const formatTodayLabel = (): string => {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(new Date());
};

export const TodaysMeetings: React.FC<TodaysMeetingsProps> = ({
  meetings,
  isLoading,
  onSelectSubmission
}) => {
  return (
    <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <Calendar className="w-4 h-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-zinc-200">Today&apos;s Evaluation Meetings</h3>
          {!isLoading && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-purple-500/15 text-purple-300 border border-purple-500/30">
              {meetings.length}
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono text-zinc-400">{formatTodayLabel()}</span>
      </div>

      <div className="p-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div
                key={i}
                className="h-28 bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 animate-pulse space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-32 bg-zinc-800 rounded" />
                  <div className="h-5 w-16 bg-zinc-800 rounded-full" />
                </div>
                <div className="h-3 w-40 bg-zinc-800 rounded" />
                <div className="h-3 w-24 bg-zinc-800 rounded" />
              </div>
            ))}
          </div>
        ) : meetings.length === 0 ? (
          <div className="py-8 text-center bg-zinc-950/40 border border-zinc-800/60 rounded-xl">
            <Calendar className="w-5 h-5 text-zinc-500 mx-auto mb-2" />
            <p className="text-xs font-medium text-zinc-300">
              No evaluation meetings scheduled for today.
            </p>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Enquiries moved to Scheduled status for today will appear here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {meetings.map((meeting) => (
              <div
                key={meeting._id}
                onClick={() => onSelectSubmission(meeting)}
                className="bg-zinc-900/50 border border-zinc-800 hover:border-purple-500/40 rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="text-sm font-semibold text-zinc-100 truncate" title={meeting.name}>
                      {meeting.name}
                    </h4>
                    <div className="mt-1 flex items-center space-x-1.5 text-zinc-400 font-mono text-xs">
                      <Phone className="w-3 h-3 text-zinc-500 flex-shrink-0" />
                      <span>{meeting.phone}</span>
                    </div>
                  </div>

                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-purple-500/15 text-purple-300 border border-purple-500/30 flex-shrink-0">
                    <Clock className="w-3 h-3 text-purple-400" />
                    <span>{formatMeetingTime(meeting.scheduledAt)}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-800/80 text-[11px]">
                  <div className="flex items-center gap-1.5 min-w-0 text-zinc-400">
                    {meeting.domain && (
                      <span className="px-2 py-0.5 rounded bg-zinc-800/70 text-zinc-300 border border-zinc-700/50 truncate">
                        {meeting.domain}
                      </span>
                    )}
                    {meeting.batchNumber && (
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono border border-zinc-700/50 flex-shrink-0">
                        {meeting.batchNumber}
                      </span>
                    )}
                    {!meeting.domain && !meeting.batchNumber && (
                      <span className="text-zinc-500">
                        {meeting.isBrototypeStudent === 'yes' ? 'Brototype Student' : 'General'}
                      </span>
                    )}
                  </div>

                  {meeting.meetLink ? (
                    <a
                      href={meeting.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border border-purple-500/30 font-medium transition flex-shrink-0"
                    >
                      <Video className="w-3 h-3 text-purple-300" />
                      <span>Join</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  ) : (
                    <span className="text-zinc-500 font-mono flex-shrink-0">No link</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
