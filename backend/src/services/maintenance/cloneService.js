import { requireTestTarget } from '../../config/maintenance.js';

const allowedCollections = new Set(['contactsubmissions', 'students']);

function validateScope({ source, target, collections }) {
  requireTestTarget(target);
  if (!source || source.toLowerCase() === target.toLowerCase()) throw new Error('Distinct databases required');
  if (!collections.length || new Set(collections).size !== collections.length ||
      collections.some(name => !allowedCollections.has(name))) {
    throw new Error('Select contactsubmissions or students');
  }
}

export async function planClone(repository, scope) {
  validateScope(scope);
  const { source, target, collections } = scope;
  const counts = {};
  for (const name of collections) counts[name] = await repository.sourceCount(source, name);
  return { source, target, collections, counts };
}

// Test fixtures keep operational fields only. Never copy identities, notes, links or login records.
function fixture(collection, row, index) {
  const name = 'Sample ' + (index + 1);
  const email = 'sample-' + index + '@example.test';
  const { createdAt, updatedAt } = row;
  const common = { name, email, createdAt, updatedAt };
  if (collection === 'students') {
    const aceId = row.aceId && index < 900 ? 'ACE' + (100 + index) : undefined;
    return { ...common, ...(aceId && { aceId }), batch: 'TEST', stack: 'Sample' };
  }
  const { isBrototypeStudent, status, sheetSyncStatus, sheetSyncAttempts } = row;
  return { ...common, phone: String(index).padStart(10, '0'), isBrototypeStudent, status,
    batchNumber: isBrototypeStudent === 'yes' ? 'TEST' : '', sheetSyncStatus, sheetSyncAttempts };
}

export async function applyClone(repository, plan, confirmation) {
  validateScope(plan);
  if (confirmation !== plan.target) throw new Error('Target confirmation required');
  const staged = [];
  try {
    for (const name of plan.collections) {
      const stage = await repository.createStage(plan.target, name);
      staged.push(stage);
      const count = await stage.copy(plan.source, (row, index) => fixture(name, row, index));
      if (count !== plan.counts[name]) throw new Error('Staging count mismatch');
    }
    // MongoDB rename is atomic per collection. Validate every stage before the first rename.
    for (const stage of staged) await stage.publish();
    return { copied: plan.counts };
  } finally {
    await Promise.all(staged.map(stage => stage.discard()));
  }
}
