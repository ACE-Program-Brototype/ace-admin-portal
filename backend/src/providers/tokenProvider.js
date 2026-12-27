import jwt from 'jsonwebtoken';

export function tokenProvider({ secret, expiresIn }) {
  return {
    sign: claims => jwt.sign(claims, secret, { expiresIn, algorithm: 'HS256' }),
    verify: token => jwt.verify(token, secret, { algorithms: ['HS256'] })
  };
}
