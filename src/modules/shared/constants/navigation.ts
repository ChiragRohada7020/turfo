import {
  Home,
  CalendarDays,
  Ticket,
  Users,
  ShieldCheck,
  Trophy,
  Building2,
  Gift,
  Wallet,
  Bell,
  Settings,
  MapPin,
  TrendingUp,
  QrCode,
  Phone,
  Newspaper,
  Sparkles,
} from "lucide-react"

export type NavItem = {
  name: string
  href: string
  icon: any
  badge?: string
  locked?: boolean
}

export const PLAYER_NAV: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "Book a Game", href: "/search", icon: CalendarDays },
  { name: "Book at Venue", href: "/book-at-venue", icon: MapPin },
  { name: "My Bookings", href: "/dashboard/bookings", icon: Ticket },
  { name: "Open Games", href: "/dashboard/open-games", icon: Users },
  { name: "Offers & Rewards", href: "/offers", icon: Gift },
  { name: "My Preferences", href: "/dashboard/preferences", icon: Settings },
  { name: "Referrals", href: "/dashboard/referrals", icon: Users },
  { name: "Rewards", href: "/dashboard/rewards", icon: Trophy },
  { name: "Tasks", href: "/dashboard/tasks", icon: ShieldCheck },
  { name: "Blogs", href: "/blogs", icon: Newspaper },
  { name: "Notifications", href: "/notifications", icon: Bell },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Support", href: "/support", icon: ShieldCheck },
  { name: "Find Players", href: "/find-players", icon: Users, locked: true },
  { name: "Teams", href: "/dashboard/teams", icon: ShieldCheck, locked: true },
  { name: "Tournaments", href: "/tournaments", icon: Trophy, locked: true },
]

export const OWNER_NAV: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "My Facilities", href: "/dashboard/facilities", icon: Building2 },
  { name: "Book at Venue", href: "/book-at-venue", icon: MapPin },
  { name: "Add Facility", href: "/dashboard/facilities/new", icon: CalendarDays },
  { name: "Bookings", href: "/dashboard/bookings", icon: Ticket },
  { name: "Verify Booking", href: "/dashboard/verify?scan=1", icon: QrCode },
  { name: "Notifications", href: "/notifications", icon: Bell },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Support", href: "/support", icon: ShieldCheck },
  { name: "Payouts", href: "/dashboard/payouts", icon: Wallet },
  { name: "Analytics", href: "/dashboard/analytics", icon: Trophy },
  { name: "Promotions", href: "/dashboard/promotions", icon: TrendingUp },
  { name: "Campaigns", href: "/dashboard/campaigns", icon: Gift },
  { name: "Offers & Rewards", href: "/offers", icon: Gift },
]

export const SPONSOR_NAV: NavItem[] = [
  { name: "Dashboard", href: "/dashboard", icon: Home },
  { name: "My Offers", href: "/dashboard/sponsor/offers", icon: Gift },
  { name: "Verify Coupon", href: "/dashboard/verify-offer?scan=1", icon: QrCode },
  { name: "Notifications", href: "/notifications", icon: Bell },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Support", href: "/support", icon: ShieldCheck },
]

export const ADMIN_NAV: NavItem[] = [
  { name: "Dashboard", href: "/admin", icon: Home },
  { name: "Users", href: "/admin/users", icon: Users },
  { name: "Facilities", href: "/admin/facilities", icon: Building2 },
  { name: "Payouts", href: "/admin?tab=payouts", icon: Wallet },
  { name: "Pending Owners", href: "/admin/pending-owners", icon: ShieldCheck },
  { name: "Offers", href: "/admin/offers", icon: Gift },
  { name: "Promotions", href: "/admin/promotions", icon: TrendingUp },
  { name: "Offer AI", href: "/admin/offer-ai", icon: Sparkles },
  { name: "WhatsApp OTP", href: "/admin/whatsapp", icon: Phone },
  { name: "Website QR", href: "/admin/website-qr", icon: QrCode },
  { name: "Settings", href: "/admin?tab=settings", icon: Settings },
  { name: "Support", href: "/support", icon: ShieldCheck },
]

export function getNavForRole(role?: string): NavItem[] {
  switch (role) {
    case "OWNER":
    case "ADMIN":
      return role === "ADMIN" ? ADMIN_NAV : OWNER_NAV
    case "SPONSOR":
      return SPONSOR_NAV
    default:
      return PLAYER_NAV
  }
}
