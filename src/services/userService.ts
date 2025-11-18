import { randomUUID } from 'node:crypto';
import { hashSecret, verifySecret } from '../utils/argon';
import { UserRecord, Role } from '../types';
import { env } from '../config/env';
import { auditService } from './auditService';
import { logger } from '../utils/logger';

class UserService {
  private users = new Map<string, UserRecord>();
  private emailIndex = new Map<string, string>();

  async registerUser(
    email: string,
    password: string,
    roles: Role[] = ['user'],
  ): Promise<UserRecord> {
    if (this.emailIndex.has(email.toLowerCase())) {
      throw Object.assign(new Error('Email already registered'), {
        status: 409,
        code: 'email_exists',
      });
    }

    const passwordHash = await hashSecret(password);
    const user: UserRecord = {
      id: randomUUID(),
      email,
      passwordHash,
      roles,
      mfaEnabled: env.MFA_ENFORCED,
      status: 'active',
      webauthnCredentials: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    this.users.set(user.id, user);
    this.emailIndex.set(email.toLowerCase(), user.id);
    await auditService.logEvent('user.registered', {
      userId: user.id,
      email: user.email,
    });
    logger.debug({ userId: user.id }, 'User registered');
    return user;
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const userId = this.emailIndex.get(email.toLowerCase());
    if (!userId) {
      return null;
    }
    return this.users.get(userId) ?? null;
  }

  async findById(userId: string): Promise<UserRecord | null> {
    return this.users.get(userId) ?? null;
  }

  async verifyPassword(
    user: UserRecord,
    password: string,
  ): Promise<boolean> {
    return verifySecret(user.passwordHash, password);
  }

  async updateUser(user: UserRecord): Promise<void> {
    user.updatedAt = new Date();
    this.users.set(user.id, user);
  }
}

export const userService = new UserService();




