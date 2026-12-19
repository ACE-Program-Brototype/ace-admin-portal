// The dropdown uses these exact labels as its option values.
export const CALL_STATUS_LABELS = Object.freeze({
  CONNECTED: 'Connect',
  NOT_CONNECTED: 'Not Connect',
  FOLLOW_UP_REQUIRED: 'Follow up Required'
});

export const CALL_STATUSES = Object.keys(CALL_STATUS_LABELS);
export const DEFAULT_CALL_STATUS = 'NOT_CONNECTED';

export const parseCallStatus = (value) => {
  if (typeof value !== 'string') return undefined;

  const normalized = value.trim().toUpperCase();
  return CALL_STATUSES.find(
    (status) => status === normalized || CALL_STATUS_LABELS[status].toUpperCase() === normalized
  );
};

export const formatCallStatus = (status) =>
  CALL_STATUS_LABELS[status] ?? CALL_STATUS_LABELS[DEFAULT_CALL_STATUS];
