export const ADMIN_ROLES = [
  "super_admin",
  "editor",
  "researcher",
  "reviewer",
  "social_manager",
  "ads_manager"
] as const;

export type AdminRole = typeof ADMIN_ROLES[number];

export const PERMISSIONS = [
  "dashboard:read",
  "departments:read",
  "departments:manage",
  "sources:read",
  "sources:manage",
  "content:read",
  "content:draft",
  "content:review",
  "content:publish",
  "members:manage",
  "alerts:read",
  "alerts:manage",
  "social:manage",
  "ads:manage",
  "audit:read"
] as const;

export type Permission = typeof PERMISSIONS[number];

const ROLE_PERMISSIONS: Record<AdminRole, readonly Permission[]> = {
  super_admin: PERMISSIONS,
  editor: [
    "dashboard:read", "departments:read", "sources:read",
    "content:read", "content:draft", "content:review", "content:publish",
    "alerts:read", "social:manage"
  ],
  researcher: [
    "dashboard:read", "departments:read", "sources:read",
    "content:read", "content:draft"
  ],
  reviewer: [
    "dashboard:read", "departments:read", "sources:read",
    "content:read", "content:review"
  ],
  social_manager: [
    "dashboard:read", "content:read", "alerts:read", "social:manage"
  ],
  ads_manager: [
    "dashboard:read", "ads:manage"
  ]
};

/**
 * Permission check only. Call this after authenticating the request and
 * resolving an active admin_members row from a verified identity provider.
 * Never trust a role supplied in request JSON, query parameters or headers.
 */
export function hasPermission(role: AdminRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" &&
    (ADMIN_ROLES as readonly string[]).includes(value);
}
