import { mutationOptions, type Query, type QueryClient, type QueryKey } from '@tanstack/react-query';
import type { CallStatus, ContactSubmission, SubmissionsResponse } from '../types';

type CachedSubmissions = SubmissionsResponse | ContactSubmission;

const isSubmissionQuery = ({ queryKey: [name] }: Query) =>
  name === 'submissions' || name === 'dashboard-overview' || name === 'submission';

function findSubmission(data: CachedSubmissions, id: string) {
  if ('data' in data) return data.data.find((item) => item._id === id);
  return data._id === id ? data : undefined;
}

// A refresh that started before the PATCH completed can still contain the old value.
function cancelSubmissionRefreshes(client: QueryClient, id: string) {
  return client.cancelQueries({
    predicate: (query) => {
      if (query.state.fetchStatus === 'idle' || !isSubmissionQuery(query)) return false;
      const data = client.getQueryData<CachedSubmissions>(query.queryKey);
      return !!data && !!findSubmission(data, id);
    }
  });
}

function updateSubmission(
  client: QueryClient,
  id: string,
  update: (current: ContactSubmission, key: QueryKey) => ContactSubmission
) {
  const queries = client.getQueriesData<CachedSubmissions>({ predicate: isSubmissionQuery });
  for (const [key, cached] of queries) {
    if (!cached) continue;
    const current = findSubmission(cached, id);
    if (!current) continue;

    const next = update(current, key);
    if (next === current) continue;

    // Editing one row should not reset the freshness timer for the whole page.
    const updatedAt = client.getQueryState(key)?.dataUpdatedAt;
    const result = 'data' in cached
      ? { ...cached, data: cached.data.map((item) => item === current ? next : item) }
      : next;
    client.setQueryData(key, result, { updatedAt });
  }
}

function optimisticCallStatus(client: QueryClient, id: string, callStatus: CallStatus) {
  const previous = new Map<QueryKey, ContactSubmission['callStatus']>();
  updateSubmission(client, id, (current, key) => {
    previous.set(key, current.callStatus);
    return { ...current, callStatus };
  });

  // Roll back just this field. Other enquiries may have been saved in the meantime.
  return () => updateSubmission(client, id, (current, key) => {
    if (!previous.has(key) || current.callStatus !== callStatus) return current;
    return { ...current, callStatus: previous.get(key) };
  });
}

export function callStatusMutationOptions(
  id: string,
  save: (id: string, value: CallStatus) => Promise<ContactSubmission>
) {
  return mutationOptions({
    mutationKey: ['call-status', id],
    retry: false,
    mutationFn: (value: CallStatus) => save(id, value),
    onMutate: async (value, { client }) => {
      await cancelSubmissionRefreshes(client, id);
      return optimisticCallStatus(client, id, value);
    },
    onSuccess: async (saved, _value, _rollback, { client }) => {
      await cancelSubmissionRefreshes(client, id);
      updateSubmission(client, id, (current) => ({
        ...current,
        callStatus: saved.callStatus,
        updatedAt: saved.updatedAt
      }));
    },
    onError: (_error, _value, rollback) => rollback?.()
  });
}
