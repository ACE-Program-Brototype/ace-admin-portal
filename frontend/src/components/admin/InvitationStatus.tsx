import { useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { Mail } from 'lucide-react';
import { AdminUser } from '../../types';
import { resendInvitation } from '../../api/admins';

const labels = {
  queued: 'Invitation queued',
  sending: 'Sending invitation…',
  accepted: 'Accepted by mail provider',
  simulated: 'Test mode · no email sent',
  unknown: 'Delivery unconfirmed',
  failed: 'Invitation failed'
};

export function InvitationStatus({ admin }: { admin: AdminUser }) {
  const client = useQueryClient();
  const id = admin.id || admin._id;
  const resend = useMutation({
    mutationFn: async () => {
      if (!id) throw new Error('Missing administrator ID');
      await resendInvitation(id);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['admins'] })
  });
  const status = admin.invitationStatus ?? 'unknown';
  return (
    <div className="rounded-lg bg-zinc-950/60 px-3 py-2 text-xs" onClick={event => event.stopPropagation()}>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <span role="status" className="text-zinc-400">{labels[status]}</span>
        <button type="button" disabled={resend.isPending || status === 'queued' || status === 'sending'}
          onClick={() => resend.mutate()}
          className="flex min-h-9 items-center gap-1 font-medium text-amber-300 disabled:opacity-50">
          <Mail size={14} /> {resend.isPending ? 'Queuing…' : 'Resend invite'}
        </button>
      </div>
      {resend.error && <p role="alert" className="text-rose-300">
        {axios.isAxiosError(resend.error) && resend.error.response?.data?.message || 'Could not resend. Try again later.'}
      </p>}
    </div>
  );
}
