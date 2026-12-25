import jwt from 'jsonwebtoken';

export const generateAccessToken = (payload) => {
  const secret = process.env.JWT_SECRET 
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

  return jwt.sign(payload, secret, { expiresIn });
};

export const verifyAccessToken = (token) => {
  const secret = process.env.JWT_SECRET
  return jwt.verify(token, secret);
};
