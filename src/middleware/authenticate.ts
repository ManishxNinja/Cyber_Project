import { NextFunction, Request, Response } from 'express';
import { tokenService } from '../services/tokenService';
import { userService } from '../services/userService';
import { rbacService } from '../services/rbacService';

export function authenticate(requiredPermissions: string[] = []) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token =
        extractTokenFromHeader(req) ??
        (req.cookies?.access_token as string | undefined);
      if (!token) {
        return res.status(401).json({ error: { message: 'Unauthorized' } });
      }
      const claims = await tokenService.verifyAccessToken(token);
      const user = await userService.findById(claims.sub);
      if (!user) {
        return res
          .status(401)
          .json({ error: { message: 'User not found' } });
      }
      if (
        requiredPermissions.length > 0 &&
        !rbacService.userHasPermissions(
          user.roles,
          requiredPermissions as any,
        )
      ) {
        return res
          .status(403)
          .json({ error: { message: 'Insufficient permissions' } });
      }
      (req as any).user = user;
      (req as any).tokenClaims = claims;
      next();
    } catch (error) {
      next(error);
    }
  };
}

function extractTokenFromHeader(req: Request) {
  const header = req.get('authorization');
  if (!header) {
    return null;
  }
  const [type, token] = header.split(' ');
  if (type?.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token;
}




