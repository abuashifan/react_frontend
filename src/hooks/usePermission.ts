import { useAuthStore } from '@/stores/useAuthStore'

export function hasPermission(permissions: string[], permission: string): boolean {
  return permissions.includes(permission) || permissions.includes('*')
}

export function usePermission() {
  const { permissions, permissionsLoaded, planFeatures } = useAuthStore()
  return {
    permissionsLoaded,
    /** Fitur paket atau add-on perusahaan, terlepas dari izin orangnya. */
    hasFeature: (feature: string): boolean => planFeatures.includes(feature),
    can: (permission: string): boolean => hasPermission(permissions, permission),
    canAny: (perms: string[]): boolean => perms.some((permission) => hasPermission(permissions, permission)),
    canAll: (perms: string[]): boolean => perms.every((permission) => hasPermission(permissions, permission)),
  }
}
