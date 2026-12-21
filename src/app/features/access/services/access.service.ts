import { Injectable, inject } from '@angular/core';
import { ApiService } from '@core/services/api';
import { Observable, map } from 'rxjs';

import type { AdminRole, AdminRoleInput, AdminUser, AdminUserInput } from '../models/access.model';

/**
 * Admin accounts and roles (UI-007).
 *
 * The backend has always had `/admin/users`, `/admin/roles` and the permission
 * catalogue; without this page a SuperAdmin could not create an admin, a role or
 * a scoped grant except through Swagger. Both collections answer plain arrays.
 */
@Injectable({ providedIn: 'root' })
export class AccessService {
  private readonly api = inject(ApiService);

  users(): Observable<AdminUser[]> {
    return this.api.get<AdminUser[]>('/admin/users');
  }

  permissionCatalog(): Observable<readonly string[]> {
    return this.api
      .get<{ items: readonly string[] }>('/admin/permissions')
      .pipe(map((answer) => answer.items));
  }

  roles(): Observable<AdminRole[]> {
    return this.api.get<AdminRole[]>('/admin/roles');
  }

  createUser(input: AdminUserInput): Observable<unknown> {
    return this.api.post<unknown>('/admin/users', input);
  }

  updateName(id: string, fullName: string): Observable<unknown> {
    return this.api.patch<unknown>(`/admin/users/${encodeURIComponent(id)}/name`, { fullName });
  }

  setPermissions(id: string, permissions: readonly string[]): Observable<unknown> {
    return this.api.patch<unknown>(`/admin/users/${encodeURIComponent(id)}/permissions`, {
      permissions,
    });
  }

  setStatus(id: string, isActive: boolean): Observable<unknown> {
    return this.api.patch<unknown>(`/admin/users/${encodeURIComponent(id)}/status`, { isActive });
  }

  assignRole(id: string, roleId: string | null): Observable<unknown> {
    return this.api.patch<unknown>(`/admin/users/${encodeURIComponent(id)}/role`, { roleId });
  }

  createRole(input: AdminRoleInput): Observable<unknown> {
    return this.api.post<unknown>('/admin/roles', input);
  }

  updateRole(id: string, input: AdminRoleInput): Observable<unknown> {
    return this.api.put<unknown>(`/admin/roles/${encodeURIComponent(id)}`, input);
  }

  removeRole(id: string): Observable<void> {
    return this.api
      .delete<unknown>(`/admin/roles/${encodeURIComponent(id)}`)
      .pipe(map(() => undefined));
  }
}
