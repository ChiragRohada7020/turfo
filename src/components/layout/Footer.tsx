"use client"

import Link from "next/link"

export function Footer() {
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
              <li><Link href="/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
              <li><Link href="/dashboard/bookings" className="hover:text-white transition-colors">My Bookings</Link></li>
              <li><Link href="/wallet" className="hover:text-white transition-colors">Wallet</Link></li>
              <li><Link href="/offers" className="hover:text-white transition-colors">Offers</Link></li>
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
