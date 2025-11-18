import { logger } from '../utils/logger';

type AuditEvent =
  | 'user.registered'
  | 'auth.login_success'
  | 'auth.login_failure'
  | 'auth.mfa_challenge'
  | 'auth.mfa_failure'
  | 'auth.token_issued'
  | 'auth.token_refreshed'
  | 'auth.token_revoked'
  | 'auth.logout'
  | 'auth.anomaly_detected';

class AuditService {
  async logEvent(event: AuditEvent, metadata: Record<string, unknown>) {
    logger.info({ event, ...metadata }, 'Audit event');
    // In production, forward to SIEM / Audit DB.
  }
}

export const auditService = new AuditService();




