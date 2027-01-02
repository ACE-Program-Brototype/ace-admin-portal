import dotenv from 'dotenv';
dotenv.config();

import { connectDB, disconnectDB } from '../config/db.js';
import { getDatabaseName } from '../config/env.js';
import { studentRepository } from '../repositories/studentRepository.js';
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

  const client = await connectDB();
  if (!client?.connection?.readyState) {
    throw new Error('[Seed Students] MongoDB connection is not available.');
  }

  let insertedCount = 0;
  let skippedCount = 0;

  for (const item of dummyStudents) {
    const normalizedEmail = item.email.trim().toLowerCase();
    const existing = await studentRepository.findByAceIdOrEmail({
      aceId: item.aceId,
      email: normalizedEmail
    });

    if (existing) {
      logger.warn('Skipped existing student seed record');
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

    await studentRepository.create(payload);
    logger.success('Created student seed record');
    insertedCount++;
  }

  logger.info('Seed students finished', { count: insertedCount });

  return { insertedCount, skippedCount, database: client.connection.name };
};

if (process.argv[1] && process.argv[1].endsWith('seedStudents.js')) {
  seedStudents()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      logger.error(`[Seed Students] Failed: ${err.message}`);
      await disconnectDB().catch(() => {});
      process.exit(1);
    });
}
