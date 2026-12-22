import React from 'react';
import { ContactSubmission, EnquiryLifecycleStatus, SubmissionsStats } from '../types';

interface StatsCardsProps {
  total: number;
  stats?: SubmissionsStats;
  submissions: ContactSubmission[];
  isLoading: boolean;
}

export const StatsCards: React.FC<StatsCardsProps> = ({
  total,
  stats: apiStats,
  submissions,
  isLoading
}) => {
  const countByStatus = (status: EnquiryLifecycleStatus): number => {
    if (apiStats?.byStatus) {
      return apiStats.byStatus[status] || 0;
    }
    return submissions.filter((s) => (s.status || 'ENQUIRED') === status).length;
  };

  const brototypeCount =
    apiStats?.brototype ??
    submissions.filter((s) => s.isBrototypeStudent === 'yes').length;
  const generalCount =
    apiStats?.general ?? Math.max(submissions.length - brototypeCount, 0);

  const enquiredCount = countByStatus('ENQUIRED');
  const connectedCount = countByStatus('CONNECTED');
  const followUpCount = countByStatus('FOLLOW_UP_REQUIRED');
  const needsActionCount = enquiredCount + connectedCount + followUpCount;

  const preparationCount = countByStatus('PREPARATION');
  const forgeCount = countByStatus('FORGE');
  const scheduledCount = countByStatus('SCHEDULED');
  const inPipelineCount = preparationCount + forgeCount + scheduledCount;

  const selectedCount = countByStatus('SELECTED');
  const onboardedCount = countByStatus('ONBOARDED');
  const convertedCount = selectedCount + onboardedCount;
  const rejectedCount =
    countByStatus('REJECTED') + countByStatus('REJECTED_ON_CALL');

  const cards = [
    {
      label: 'Total Enquiries',
      value: apiStats?.total ?? total,
      breakdown: [
        { label: 'Brototype', count: brototypeCount },
        { label: 'General', count: generalCount }
      ]
    },
    {
      label: 'Needs Action',
      value: needsActionCount,
      breakdown: [
        { label: 'Enquired', count: enquiredCount },
        { label: 'Connected', count: connectedCount },
        { label: 'Follow Up', count: followUpCount }
      ]
    },
    {
      label: 'In Pipeline',
      value: inPipelineCount,
      breakdown: [
        { label: 'Prep', count: preparationCount },
        { label: 'Forge', count: forgeCount },
        { label: 'Scheduled', count: scheduledCount }
      ]
    },
    {
      label: 'Selected / Onboarded',
      value: convertedCount,
      breakdown: [
        { label: 'Onboarded', count: onboardedCount },
        { label: 'Rejected', count: rejectedCount }
      ]
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
      {cards.map((stat) => (
        <div
          key={stat.label}
          className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 flex flex-col justify-between"
        >
          <div>
            <span className="text-xs font-medium text-zinc-400">{stat.label}</span>
            <div className="mt-1.5 text-2xl font-semibold text-zinc-100 tracking-tight font-mono">
              {isLoading ? (
                <div className="h-7 w-12 bg-zinc-800 animate-pulse rounded" />
              ) : (
                stat.value
              )}
            </div>
          </div>

          <div
            className={`mt-3 pt-2.5 border-t border-zinc-800/70 grid gap-2 ${
              stat.breakdown.length === 3 ? 'grid-cols-3' : 'grid-cols-2'
            }`}
          >
            {stat.breakdown.map((item) => (
              <div key={item.label} className="min-w-0">
                <div className="text-[10px] text-zinc-500 truncate" title={item.label}>
                  {item.label}
                </div>
                <div className="text-xs font-mono font-medium text-zinc-200 mt-0.5">
                  {isLoading ? (
                    <div className="h-3.5 w-6 bg-zinc-800 animate-pulse rounded mt-1" />
                  ) : (
                    item.count
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
