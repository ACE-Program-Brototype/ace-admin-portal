import mongoose from 'mongoose';

function isWebUrl(value) {
  if (value == null) return true;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const studentSchema = new mongoose.Schema({
  // Internal migration identity only. Never derive this from an editable profile field.
  sourceKey: { type: String, immutable: true, match: /^ace-web:[a-z]+$/ },
  aceId: {
    type: String,
    trim: true,
    match: /^ACE[1-9]\d{2}$/,
    required() {
      return !this.sourceKey || (this.isNew && !this.$locals.initialImport);
    }
  },
  name: { type: String, trim: true, required: true },
  batch: { type: String, trim: true, required: true },
  stack: { type: String, trim: true, required: true },
  email: { type: String, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  github: { type: String, trim: true, validate: isWebUrl },
  linkedin: { type: String, trim: true, validate: isWebUrl },
  photoUrl: { type: String, trim: true, validate: isWebUrl },
  photoPublicId: { type: String, trim: true }
}, { timestamps: true, collection: 'students', toJSON: { virtuals: true } });

studentSchema.virtual('isIncomplete').get(function () {
  return !this.aceId;
});

studentSchema.index({ aceId: 1 }, {
  unique: true, partialFilterExpression: { aceId: { $type: 'string' } }
});
studentSchema.index({ sourceKey: 1 }, {
  unique: true, partialFilterExpression: { sourceKey: { $type: 'string' } }
});

export const Student = mongoose.model('Student', studentSchema);
