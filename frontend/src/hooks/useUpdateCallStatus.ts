import { useIsMutating, useMutation } from '@tanstack/react-query';
import { updateEnquiryCallStatus } from '../api/submissions';
import { callStatusMutationOptions } from '../queries/callStatus';

export const useUpdateCallStatus = (id: string) => {
  const options = callStatusMutationOptions(id, updateEnquiryCallStatus);
  const mutation = useMutation(options);
  // A card can unmount and reappear while its request is still in flight.
  const pending = useIsMutating({ mutationKey: options.mutationKey });

  return {
    mutate: mutation.mutate,
    isPending: pending > 0,
    isError: mutation.isError,
    pendingValue: mutation.isPending ? mutation.variables : undefined
  };
};
