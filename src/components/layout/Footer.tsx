"use client"

import Link from "next/link"
import { useSession } from "next-auth/react"

const ACCOUNT_LINKS: Record<string, { label: string; href: string }[]> = {
  PLAYER: [
    { label: "Dashboard", href: "/dashboard" },
    { label: "My Bookings", href: "/dashboard/bookings" },
    { label: "Offers & Rewards", href: "/offers" },
    { label: "Support", href: "/support" },
  ],
  OWNER: [
    { label: "Dashboard", href: "/dashboard" },
    { label: "My Facilities", href: "/dashboard/facilities" },
    { label: "Bookings", href: "/dashboard/bookings" },
    { label: "Payouts", href: "/dashboard/payouts" },
    { label: "Analytics", href: "/dashboard/analytics" },
    { label: "Promotions", href: "/dashboard/promotions" },
  ],
  SPONSOR: [
    { label: "Dashboard", href: "/dashboard" },
    { label: "My Offers", href: "/dashboard/sponsor/offers" },
    { label: "Verify Coupon", href: "/dashboard/verify-offer?scan=1" },
  ],
  ADMIN: [
    { label: "Dashboard", href: "/admin" },
    { label: "Users", href: "/admin/users" },
    { label: "Offers", href: "/admin/offers" },
    { label: "Support", href: "/support" },
  ],
}

export function Footer() {
  const { data: session } = useSession()
  const role = session?.user?.role as string | undefined
  const accountLinks = role && ACCOUNT_LINKS[role] ? ACCOUNT_LINKS[role] : ACCOUNT_LINKS.PLAYER

  return (
    <footer className="border-t border-white/10 bg-[#080f15] mt-auto">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div>
            <Link href="/" className="text-xl font-black tracking-tight text-white">
              Strikora
            </Link>
            <p className="mt-2 text-sm text-slate-400">
              Book turfs, courts, and gaming zones near you. Play, compete, and earn rewards.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Explore</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link href="/search" className="hover:text-white transition-colors">Book a Game</Link></li>
              <li><Link href="/book-at-venue" className="hover:text-white transition-colors">Book at Venue</Link></li>
              <li><Link href="/blogs" className="hover:text-white transition-colors">Blogs</Link></li>
              <li><Link href="/tournaments" className="hover:text-white transition-colors">Tournaments</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Account</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              {accountLinks.map((l) => (
                <li key={l.href}><Link href={l.href} className="hover:text-white transition-colors">{l.label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white mb-4 uppercase tracking-wider">Legal</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li><Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/support" className="hover:text-white transition-colors">Support</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 pt-8">
          <p className="text-xs text-slate-500 text-center">
            © {new Date().getFullYear()} Strikora. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  )
}
