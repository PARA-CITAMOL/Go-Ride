import type { Profile, ShopAccess } from '../types'

export function resolvePostAuthPath(
  profile: Profile | null,
  shops: ShopAccess[],
): string {
  if (!profile) return '/dashboard'
  if (profile.role === 'admin') return '/admin'

  const hasApprovedShop = shops.some(
    (access) => access.shop.verificationStatus === 'approved',
  )

  if (hasApprovedShop) return '/shop/dashboard'
  if (shops.length > 0) return '/shop/application'
  if (profile.role === 'shop_owner') return '/shop/application'

  return '/dashboard'
}
