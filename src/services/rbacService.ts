import { Role } from '../types';

type Permission =
  | 'read:profile'
  | 'write:profile'
  | 'manage:users'
  | 'view:audit'
  | 'manage:audit';

const rolePermissions: Record<Role, Permission[]> = {
  user: ['read:profile', 'write:profile'],
  admin: ['read:profile', 'write:profile', 'manage:users', 'view:audit'],
  security_analyst: ['view:audit', 'manage:audit'],
  service_account: ['read:profile'],
};

class RbacService {
  hasPermissions(role: Role, permissions: Permission[]) {
    const allowed = rolePermissions[role] ?? [];
    return permissions.every((permission) =>
      allowed.includes(permission),
    );
  }

  userHasPermissions(userRoles: Role[], permissions: Permission[]) {
    return userRoles.some((role) =>
      this.hasPermissions(role, permissions),
    );
  }
}

export const rbacService = new RbacService();




