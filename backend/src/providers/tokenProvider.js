import jwt from 'jsonwebtoken';

export function tokenProvider({ secret, expiresIn }) {
  return {
    sign: claims => jwt.sign(claims, secret, { expiresIn }),
    verify: token => jwt.verify(token, secret)
  };
}
