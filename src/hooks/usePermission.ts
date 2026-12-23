import { useAuthStore } from '@/store/authStore';

/**
 * Indica si el usuario puede usar una acción. Solo oculta botones: el servidor valida siempre.
 * Las sesiones guardadas antes de que el login enviara permisos no los traen; en ese caso se
 * muestra todo y el servidor rechaza lo que no corresponda hasta que la persona vuelva a entrar.
 */
export function useHasPermission(permission: string): boolean {
  const user = useAuthStore((s) => s.user);
  if (!user || user.permissions === undefined) return true;
  return user.is_super_admin === true || user.permissions.includes(permission);
}
