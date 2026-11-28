import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Sports Tournaments",
  description: "Join and register for sports tournaments on Strikora. Football, cricket, badminton and more competitive events.",
  alternates: { canonical: "https://strikora.in/tournaments" },
  openGraph: {
    title: "Sports Tournaments | Strikora",
    description: "Join and register for sports tournaments.",
    url: "https://strikora.in/tournaments",
  },
}

export default function TournamentsLayout({ children }: { children: React.ReactNode }) {
  return children
}
