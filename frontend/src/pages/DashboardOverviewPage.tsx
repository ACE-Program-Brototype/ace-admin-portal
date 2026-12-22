import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { fetchSubmissions } from '../api/submissions';
import { StatsCards } from '../components/StatsCards';
import { TodaysMeetings } from '../components/TodaysMeetings';
import { TopDomainsChart } from '../components/TopDomainsChart';
import { SubmissionsTable } from '../components/SubmissionsTable';
import { Inbox, ArrowRight, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const DashboardOverviewPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Fetch recent submissions (first 50 for analytics and recent activity)
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard-overview', 'recent'],
    queryFn: () =>
      fetchSubmissions({
        page: 1,
        limit: 50
      }),
    staleTime: 1000 * 20
  });

  // Fetch scheduled submissions to display today's evaluation meetings
  const { data: scheduledData, isLoading: isLoadingScheduled } = useQuery({
    queryKey: ['dashboard-overview', 'scheduled-today'],
    queryFn: () =>
      fetchSubmissions({
        page: 1,
        limit: 100,
        status: 'SCHEDULED',
        sort: 'scheduledAt'
      }),
    staleTime: 1000 * 20
  });

  const submissions = data?.data || [];
  const total = data?.total || 0;
  const recentSubmissions = submissions.slice(0, 6);

  const now = new Date();
  const todaysMeetings = (scheduledData?.data || [])
    .filter((sub) => {
      if (sub.status !== 'SCHEDULED' || !sub.scheduledAt) return false;
      const d = new Date(sub.scheduledAt);
      if (Number.isNaN(d.getTime())) return false;
      return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    })
    .sort((a, b) => new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime());

  // Calculate domain breakdown for Brototype students
  const domainCounts = submissions.reduce((acc, curr) => {
    if (curr.isBrototypeStudent === 'yes' && curr.domain) {
      acc[curr.domain] = (acc[curr.domain] || 0) + 1;
    }
    return acc;
  }, {} as Record<string, number>);

  const sortedDomains = Object.entries(domainCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-zinc-900 via-zinc-900/90 to-zinc-950 border border-zinc-800 rounded-2xl p-6 sm:p-7 shadow-sm">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700/60 text-[11px] font-medium mb-2.5">
              <Sparkles className="w-3 h-3 text-amber-400" />
              <span>Admin Console</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-100 tracking-tight">
              Welcome back, {user?.name || 'Admin'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-xl">
              Monitor incoming student applications, Google Sheets synchronization, and domain preferences across the ACE community.
            </p>
          </div>

          <div className="flex-shrink-0">
            <Link
              to="/enquiries"
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-zinc-100 hover:bg-white text-zinc-950 font-medium text-xs rounded-xl transition shadow-sm cursor-pointer"
            >
              <Inbox className="w-4 h-4" />
              <span>View All Enquiries</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </div>
        </div>
      </div>

      {/* Metrics Cards */}
      <div>
        <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-3">
          Overview Metrics
        </h2>
        <StatsCards total={total} submissions={submissions} isLoading={isLoading} />
      </div>

      {/* Today's Scheduled Evaluation Meetings */}
      <TodaysMeetings
        meetings={todaysMeetings}
        isLoading={isLoadingScheduled}
        onSelectSubmission={(sub) =>
          navigate(`/enquiries/${sub._id}`, { state: { submission: sub } })
        }
      />

      {/* Top Student Domains Bar Chart */}
      <TopDomainsChart domains={sortedDomains} isLoading={isLoading} />

      {/* Recent Enquiries */}
      <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl overflow-hidden flex flex-col justify-between">
        <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Inbox className="w-4 h-4 text-zinc-400" />
            <h3 className="text-sm font-semibold text-zinc-200">Recent Enquiries</h3>
          </div>
          <Link
            to="/enquiries"
            className="text-xs font-medium text-zinc-400 hover:text-zinc-200 inline-flex items-center space-x-1 transition"
          >
            <span>See all ({total})</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="p-4 flex-1">
          <SubmissionsTable
            submissions={recentSubmissions}
            isLoading={isLoading}
            onSelectSubmission={(sub) =>
              navigate(`/enquiries/${sub._id}`, { state: { submission: sub } })
            }
          />
        </div>
      </div>
    </div>
  );
};

