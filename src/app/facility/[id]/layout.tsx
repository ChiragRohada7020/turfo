import type { Metadata } from "next"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  try {
    const f = await prisma.facility.findUnique({ where: { id: params.id }, select: { name: true, city: true, state: true, description: true, sportTypes: true } })
    await prisma.$disconnect()
    if (!f) return { title: "Facility" }
    const title = `${f.name} - Book ${f.sportTypes.join(", ")} in ${f.city || "India"}`
    const description = (f.description || `Book ${f.name} in ${f.city || ""}, ${f.state || ""} on Strikora.`).slice(0, 160)
    return {
      title,
      description,
      alternates: { canonical: `https://strikora.in/facility/${params.id}` },
      openGraph: { title, description, url: `https://strikora.in/facility/${params.id}` },
    }
  } catch {
    await prisma.$disconnect()
    return { title: "Facility" }
  }
}

export default async function FacilityLayout({ children, params }: { children: React.ReactNode; params: { id: string } }) {
  let jsonLd: any = null
  try {
    const f = await prisma.facility.findUnique({ where: { id: params.id }, select: { name: true, city: true, state: true, description: true, sportTypes: true, address: true, latitude: true, longitude: true, images: true } })
    await prisma.$disconnect()
    if (f) {
      const breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://strikora.in" },
          { "@type": "ListItem", position: 2, name: "Facilities", item: "https://strikora.in/search" },
          { "@type": "ListItem", position: 3, name: f.name, item: `https://strikora.in/facility/${params.id}` },
        ],
      }
      jsonLd = [
        {
          "@context": "https://schema.org",
          "@type": "SportsActivityLocation",
        name: f.name,
        description: f.description || undefined,
        address: {
          "@type": "PostalAddress",
          streetAddress: f.address || undefined,
          addressLocality: f.city || undefined,
          addressRegion: f.state || undefined,
          addressCountry: "IN",
        },
        geo: (f.latitude && f.longitude) ? { "@type": "GeoCoordinates", latitude: f.latitude, longitude: f.longitude } : undefined,
        image: f.images?.[0] || undefined,
      },
      breadcrumb,
    ]
    }
  } catch {}
  return (
    <>
      {jsonLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      )}
      {children}
    </>
  )
}
