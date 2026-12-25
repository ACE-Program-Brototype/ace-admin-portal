import { passwordRounds } from '../config/env.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const adminSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
        'Please provide a valid email address'
      ]
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false // Exclude password from query results by default for safety
    },
    name: {
      type: String,
      trim: true,
      default: 'Admin'
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    role: {
      type: String,
      trim: true,
      default: 'Admin'
    },
    isSuperAdmin: {
      type: Boolean,
      default: false
    },
    accountStatus: { type: String, enum: ['active', 'pending'], default: 'active' },
    sessionVersion: { type: Number, default: 0, select: false },
    invitationStatus: { type: String, enum: ['queued', 'sending', 'accepted', 'failed', 'unknown', 'simulated'] },
    // Embed bounded mail intents and verification state so credential changes and enqueue are atomic.
    security: { type: mongoose.Schema.Types.Mixed, select: false },
    isBlocked: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true, optimisticConcurrency: true
  }
);

// Indexes
adminSchema.index({ isSuperAdmin: 1 });
adminSchema.index({ isBlocked: 1 });
adminSchema.index({ role: 1 });
adminSchema.index({ createdAt: -1 });

adminSchema.index({ 'security.jobs.nextAt': 1 }, { sparse: true });

// All writers provide plaintext only when changing a password. Other saves preserve the stored hash.
adminSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, passwordRounds());
  }
});

adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

export const Admin = mongoose.model('Admin', adminSchema);
