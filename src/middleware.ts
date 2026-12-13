import { defineMiddleware } from 'astro:middleware';
import { getSessionUser } from './lib/auth';

const PRIVATE_PREFIXES = ['/dashboard', '/crm'];

export const onRequest = defineMiddleware(async (context, next) => {
  const user = getSessionUser(context.cookies);
  context.locals.user = user;

  const { pathname } = context.url;
  const isPrivateRoute = PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isPrivateRoute && !user) {
    return context.redirect('/login');
  }

  return next();
});
