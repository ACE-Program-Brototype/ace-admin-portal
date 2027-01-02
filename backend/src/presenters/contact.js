export function initialHistoryEntry(submission, changedAt = submission.createdAt) {
  return {
    status: submission.status || 'ENQUIRED', previousStatus: null,
    changedByName: 'Candidate (Form Submission)', changedAt,
    notes: submission.message || 'Initial contact enquiry'
  };
}

export function formatSubmission(submission) {
  if (submission.statusHistory?.length) return submission;
  return { ...submission, statusHistory: [initialHistoryEntry(submission)] };
}
