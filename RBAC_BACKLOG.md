# RBAC Backlog

How permissions work now (2026-11-10): every button, menu item and page follows the backend's real permission set (`GET /users/{id}/permissions`, keys like `contacts.delete`) through `useCan(module, action)` / `<PermissionGuard module action>` / `<RouteGuard module>` (`src/lib/hooks/usePermissions.ts`, `src/lib/permissions/constants.ts`). Default sets per role are documented in `docs/api/FRONTEND_HANDOFF.md` section 19. Agents (Sales/Support/Employee) see only their own and unassigned chats; that is enforced by the API.

## Still open

- **Contracts, Inventory, Automation** - modules are hidden behind feature flags and Owner/Admin only; their inner Create/Edit/Delete controls are not wrapped with `PermissionGuard` yet. Wrap them before re-enabling the modules.
- **Contacts and deals ownership for agents** - agents only see their own *chats*; contacts and deals are still visible company-wide (branch rules apply). Decide whether Sales should see only contacts/deals they own, then add the same server-side filter.
- **No UI for per-user permission overrides** - `useUpdateUserPermissionsMutation` (`src/lib/api/users.api.ts`) exists but has no screen. Roles can already be edited per role in Settings -> Roles.
