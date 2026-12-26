import 'dotenv/config';
import jwt from 'jsonwebtoken';

function generateStudentToken(studentId) {
  if (!studentId || !/^[a-f\d]{24}$/i.test(studentId)) {
    throw new Error('Usage: npm run --silent student:token -- <studentMongoId>');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('Set JWT_SECRET in the environment or in backend/.env.');
  }

  const expiresIn = process.env.STUDENT_JWT_EXPIRES_IN || '1h';
  return jwt.sign(
    { id: studentId, role: 'student' },
    secret,
    { expiresIn }
  );
}

try {
  console.log(generateStudentToken(process.argv[2]));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
