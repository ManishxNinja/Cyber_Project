import { Response } from 'express';
import { env } from '../config/env';

export function setRefreshTokenCookie(
  res: Response,
  refreshToken: string,
) {
  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    maxAge: 1000 * 60 * 60 * 24 * 30,
    path: '/oauth/token',
    domain: env.COOKIE_DOMAIN,
  });
}

export function clearRefreshTokenCookie(res: Response) {
  res.cookie('refresh_token', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    maxAge: 0,
    path: '/oauth/token',
    domain: env.COOKIE_DOMAIN,
  });
}

export function setAccessTokenCookie(res: Response, token: string) {
  res.cookie('access_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    maxAge: 1000 * 60 * 10,
    path: '/',
    domain: env.COOKIE_DOMAIN,
  });
}

export function clearAccessTokenCookie(res: Response) {
  res.cookie('access_token', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    maxAge: 0,
    path: '/',
    domain: env.COOKIE_DOMAIN,
  });
}




