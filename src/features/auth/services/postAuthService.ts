import { resolvePostAuthPath } from '../lib/roleRouting'
import { fetchProfile } from './profileService'
import { fetchMyShopAccess } from './shopService'

export async function getPostAuthDestination(userId: string): Promise<string> {
  const [profile, shops] = await Promise.all([
    fetchProfile(userId),
    fetchMyShopAccess(userId),
  ])

  return resolvePostAuthPath(profile, shops)
}
