import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { connectDB, getDatabaseName } from '../config/db.js';
import { findStudentByAceIdOrEmail, createStudent } from '../repositories/studentRepository.js';
import { hashPassword } from '../utils/password.js';
import { logger } from '../utils/logger.js';

const testStudentPassword = process.env.SEED_STUDENT_PASSWORD || 'Student@123';

const dummyStudents = [
  {
    aceId: 'ACE991',
    name: 'Test Student With Password',
    batch: 'BCR999',
    stack: 'MERN',
    email: 'student.test@example.com',
    hasPassword: true
  },
  {
    aceId: 'ACE992',
    name: 'Test Student No Password',
    batch: 'BCR999',
    stack: 'MERN',
    email: 'student.nopass@example.com',
    hasPassword: false
  }
];

export const seedStudents = async () => {
  const dbName = getDatabaseName();
  if (process.env.NODE_ENV === 'production' || dbName === 'ace') {
    throw new Error(
      `[Seed Students] Refusing to seed dummy students into protected database "${dbName}" (NODE_ENV="${process.env.NODE_ENV || ''}").`
    );
  }

  await connectDB();
  if (!mongoose.connection.readyState) {
    throw new Error('[Seed Students] MongoDB connection is not available.');
  }

  let insertedCount = 0;
  let skippedCount = 0;

  for (const item of dummyStudents) {
    const normalizedEmail = item.email.trim().toLowerCase();
    const existing = await findStudentByAceIdOrEmail({
      aceId: item.aceId,
      email: normalizedEmail
    });

    if (existing) {
      logger.warn(
        `[Seed Students] Skipped ${item.aceId} / ${normalizedEmail} (already exists as ${existing.aceId || existing._id})`
      );
      skippedCount++;
      continue;
    }

    const payload = {
      aceId: item.aceId,
      name: item.name,
      batch: item.batch,
      stack: item.stack,
      email: normalizedEmail
    };

    if (item.hasPassword) {
      payload.password = await hashPassword(testStudentPassword);
    }

    const created = await createStudent(payload);
    logger.success(
      `[Seed Students] Created ${created.aceId} (${created.email}) - password ${item.hasPassword ? 'set' : 'not set'}`
    );
    insertedCount++;
  }

  logger.info(
    `[Seed Students] Done on "${mongoose.connection.name}": ${insertedCount} inserted, ${skippedCount} skipped.`
  );

  return { insertedCount, skippedCount, database: mongoose.connection.name };
};

if (process.argv[1] && process.argv[1].endsWith('seedStudents.js')) {
  seedStudents()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error(`[Seed Students] Failed: ${err.message}`);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
