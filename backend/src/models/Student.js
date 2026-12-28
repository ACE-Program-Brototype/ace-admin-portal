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
  aceId: {
    type: String,
    trim: true,
    match: /^ACE[1-9]\d{2}$/,
    required() {
      // Allow unrelated edits to existing profiles that still lack an ID.
      return this.isNew || this.isModified('aceId');
    }
  },
  name: { type: String, trim: true, required: true },
  batch: { type: String, trim: true, required: true },
  stack: { type: String, trim: true, required: true },
  email: { type: String, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  github: { type: String, trim: true, validate: isWebUrl },
  linkedin: { type: String, trim: true, validate: isWebUrl },
  photoUrl: { type: String, trim: true, validate: isWebUrl },
  photoPublicId: { type: String, trim: true },
  resumeUrl: { type: String, trim: true, validate: isWebUrl },
  resumePublicId: { type: String, trim: true },
  password: { type: String, minlength: 6, select: false }
}, { timestamps: true, collection: 'students', toJSON: { virtuals: true } });

studentSchema.virtual('isIncomplete').get(function () {
  return !this.aceId;
});

studentSchema.index({ aceId: 1 }, {
  unique: true, partialFilterExpression: { aceId: { $type: 'string' } }
});

export const Student = mongoose.model('Student', studentSchema);
