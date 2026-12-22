export async function markCurrentEnquiriesAsBrototype(maintenance, apply) {
  const before = await maintenance.categories();
  if (!apply) return { preview: true, ...before };
  const updated = before.remaining ? await maintenance.markBrototype() : 0;
  const { total, brototype } = await maintenance.categories();
  return { total, updated, brototype };
}
