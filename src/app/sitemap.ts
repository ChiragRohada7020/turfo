import type { MetadataRoute } from "next"
import { BLOGS } from "@/lib/blogs"
import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = "https://strikora.in"
  const blogEntries = BLOGS.map((post) => ({
    url: `${base}/blogs/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }))

  let facilityEntries: MetadataRoute.Sitemap = []
  let dbBlogEntries: MetadataRoute.Sitemap = []
  try {
    const facilities = await prisma.facility.findMany({ where: { isActive: true }, select: { id: true, updatedAt: true } })
    facilityEntries = facilities.map((f) => ({
      url: `${base}/facility/${f.id}`,
      lastModified: f.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }))
    const posts = await prisma.blogPost.findMany({ select: { slug: true, createdAt: true } })
    dbBlogEntries = posts.map((p) => ({
      url: `${base}/blogs/${p.slug}`,
      lastModified: p.createdAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }))
  } catch (e) {
    // ignore
  } finally {
    await prisma.$disconnect()
  }

  return [
    { url: `${base}/`, lastModified: new Date(), changeFrequency: "daily", priority: 1 },
    { url: `${base}/search`, lastModified: new Date(), changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/offers`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/tournaments`, lastModified: new Date(), changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/blogs`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.8 },
    ...blogEntries,
    ...dbBlogEntries,
    ...facilityEntries,
    { url: `${base}/leaderboard`, lastModified: new Date(), changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/terms`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.3 },
    { url: `${base}/privacy`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.3 },
  ]
}
