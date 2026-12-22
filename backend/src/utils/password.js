import bcrypt from 'bcryptjs';

export const hashPassword = async (plainPassword) => {
  const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10) || 10;
  const salt = await bcrypt.genSalt(saltRounds);
  return bcrypt.hash(plainPassword, salt);
};

export const comparePassword = (plainPassword, hashedPassword) => {
  return bcrypt.compare(plainPassword, hashedPassword);
};
