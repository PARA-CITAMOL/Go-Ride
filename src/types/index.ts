export type UserRole = 'customer' | 'shop_owner' | 'admin'

export type BookingStatus =
  | 'requested'
  | 'accepted'
  | 'declined'
  | 'active'
  | 'completed'
  | 'cancelled'

export interface Profile {
  id: string
  fullName: string
  email: string
  role: UserRole
  createdAt: string
}
