/** One admin account from `GET /admin/users`. */
export interface AdminUser {
  readonly id: string;
  readonly fullName: string;
  readonly email: string;
  readonly isActive: boolean;
  readonly adminRoleId: string | null;
  readonly permissions: readonly string[];
}

/** One role from `GET /admin/roles`. */
export interface AdminRole {
  readonly id: string;
  readonly name: string;
  readonly isSystem: boolean;
  readonly permissions: readonly string[];
}

export interface AdminUserInput {
  readonly email: string;
  readonly fullName: string;
  readonly password: string;
  readonly permissions: readonly string[];
}

export interface AdminRoleInput {
  readonly name: string;
  readonly permissions: readonly string[];
}
