import React from 'react';
import axios from 'axios';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchSubmissionById } from '../api/submissions';
import { ContactSubmission } from '../types';
import { SubmissionDetailView } from '../components/SubmissionDetailView';
import { AlertCircle, ArrowLeft } from 'lucide-react';

export const EnquiryDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const stateSubmission = (location.state as { submission?: ContactSubmission } | null)?.submission;

  const {
    data: submission,
    isLoading,
    isError,
    error,
    refetch
  } = useQuery({
    queryKey: ['submission', id],
    queryFn: () => fetchSubmissionById(id!),
    enabled: Boolean(id),
    initialData: stateSubmission && stateSubmission._id === id ? stateSubmission : undefined
  });

  if (isLoading && !submission) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-pulse">
        <div className="h-10 bg-zinc-800/60 rounded-lg w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-32 bg-zinc-800/50 rounded-xl" />
            <div className="h-64 bg-zinc-800/50 rounded-xl" />
          </div>
          <div className="h-80 bg-zinc-800/50 rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !submission) {
    const errorMsg = axios.isAxiosError<{ message?: string }>(error)
      ? error.response?.data?.message || error.message
      : error instanceof Error
      ? error.message
      : 'Enquiry not found.';

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
        <button
          type="button"
          onClick={() => navigate('/enquiries')}
          className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-zinc-300 hover:text-white text-xs font-medium transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Enquiries</span>
        </button>

        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
          {id && (
            <button
              type="button"
              onClick={() => refetch()}
              className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 rounded text-xs font-medium transition cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <SubmissionDetailView
      submission={submission}
      onBack={() => navigate('/enquiries')}
      onStatusUpdated={(updated) => {
        queryClient.setQueryData(['submission', id], updated);
      }}
    />
  );
};
