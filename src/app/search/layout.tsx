import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Search Sports Turfs & Facilities",
  description: "Search and book sports turfs, cricket nets, football grounds, badminton courts and gaming zones near you on Strikora.",
  alternates: { canonical: "https://strikora.in/search" },
  openGraph: {
    title: "Search Sports Turfs & Facilities | Strikora",
    description: "Find and book sports turfs and facilities near you.",
    url: "https://strikora.in/search",
  },
}

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children
}
