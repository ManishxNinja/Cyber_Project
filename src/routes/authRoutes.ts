import { Router } from 'express';
import { authController } from '../controllers/authController';
import { authenticate } from '../middleware/authenticate';

export const router = Router();

router.post('/register', (req, res, next) =>
  authController.register(req, res).catch(next),
);

router.post('/authorize', (req, res, next) =>
  authController.authorize(req, res).catch(next),
);

router.post('/token', (req, res, next) =>
  authController.token(req, res).catch(next),
);

router.post('/introspect', (req, res, next) =>
  authController.introspect(req, res).catch(next),
);

router.post('/revoke', (req, res, next) =>
  authController.revoke(req, res).catch(next),
);

router.post('/logout', (req, res, next) =>
  authController.logout(req, res).catch(next),
);

router.post(
  '/mfa/setup',
  authenticate(['write:profile']),
  (req, res, next) => authController.mfaSetup(req, res).catch(next),
);

router.post(
  '/webauthn/register/start',
  authenticate(['write:profile']),
  (req, res, next) =>
    authController.webauthnRegisterStart(req, res).catch(next),
);

router.post(
  '/webauthn/register/finish',
  authenticate(['write:profile']),
  (req, res, next) =>
    authController.webauthnRegisterFinish(req, res).catch(next),
);

router.post('/webauthn/authenticate/start', (req, res, next) =>
  authController.webauthnAuthenticateStart(req, res).catch(next),
);

router.post('/webauthn/authenticate/finish', (req, res, next) =>
  authController.webauthnAuthenticateFinish(req, res).catch(next),
);




