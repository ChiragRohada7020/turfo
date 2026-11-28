import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Sports Offers & Rewards",
  description: "Discover sponsored sports offers, gaming discounts, turf booking deals and rewards on Strikora. Redeem coupons and earn points.",
  alternates: { canonical: "https://strikora.in/offers" },
  openGraph: {
    title: "Sports Offers & Rewards | Strikora",
    description: "Sponsored sports offers, gaming discounts and turf booking deals.",
    url: "https://strikora.in/offers",
  },
}

export default function OffersLayout({ children }: { children: React.ReactNode }) {
  return children
}
