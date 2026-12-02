import { notFound, redirect } from "next/navigation"
import { BLOGS } from "@/lib/blogs"
import { prisma } from "@/lib/prisma"

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<import("next").Metadata> {
  const staticPost = BLOGS.find((p) => p.slug === params.slug)
  const dbPostRaw = staticPost ? null : await prisma.blogPost.findUnique({ where: { slug: params.slug } })
  const post = staticPost || (dbPostRaw ? {
    slug: dbPostRaw!.slug,
    title: dbPostRaw!.title,
    description: dbPostRaw!.description || "",
    content: dbPostRaw!.content,
    category: "Facility",
    image: dbPostRaw!.image || "/placeholder.svg",
    date: dbPostRaw!.createdAt.toISOString(),
    readTime: "3 min read",
  } : null)
  if (!post) return {}
  return {
    title: `${post.title} | Strikora Blog`,
    description: post.description,
    alternates: { canonical: `https://strikora.in/blogs/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.date,
      images: [{ url: post.image }],
    },
  }
}

export default async function BlogDetailPage({ params }: { params: { slug: string } }) {
  const staticPost = BLOGS.find((p) => p.slug === params.slug)
  const dbPostRaw = staticPost ? null : await prisma.blogPost.findUnique({ where: { slug: params.slug } })
  const post = staticPost || (dbPostRaw ? {
    slug: dbPostRaw!.slug,
    title: dbPostRaw!.title,
    description: dbPostRaw!.description || "",
    content: dbPostRaw!.content,
    category: "Facility",
    image: dbPostRaw!.image || "/placeholder.svg",
    date: dbPostRaw!.createdAt.toISOString(),
    readTime: "3 min read",
  } : null)
  if (!post) notFound()

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <h1 className="text-2xl font-bold mb-4">Blog Post</h1>
      <div className="p-4 sm:p-6">
        <h2 className="text-lg font-bold">{post.title}</h2>
        <p className="text-sm text-slate-400">{post.description}</p>
        <div className="mt-4 prose prose-slate max-w-none">{post.content}</div>
      </div>
    </div>
  )
}
