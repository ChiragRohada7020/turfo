import { notFound } from "next/navigation"
import Link from "next/link"
import { BLOGS } from "@/lib/blogs"
import { prisma } from "@/lib/prisma"
import { Breadcrumbs } from "@/components/layout/Breadcrumbs"
import { Share } from "lucide-react"

interface BlogPost {
  slug: string
  title: string
  description: string
  content: string
  category: string
  image: string
  date: string
  readTime: string
}

function resolvePost(params: { slug: string }) {
  const staticPost = BLOGS.find((p) => p.slug === params.slug)
  if (staticPost) return staticPost
  return null
}

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const staticPost = resolvePost(params)
  const dbPostRaw = staticPost ? null : await prisma.blogPost.findUnique({ where: { slug: params.slug } })
  const post: BlogPost | null = staticPost || (dbPostRaw ? {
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
  const staticPost = resolvePost(params)
  const dbPostRaw = staticPost ? null : await prisma.blogPost.findUnique({ where: { slug: params.slug } })
  const post: BlogPost | null = staticPost || (dbPostRaw ? {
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

  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Blogs", href: "/blogs" },
    { label: post.title, href: `/blogs/${post.slug}` },
  ]

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    image: post.image,
    datePublished: post.date,
    dateModified: post.date,
    author: {
      "@type": "Organization",
      name: "Strikora",
      url: "https://strikora.in",
    },
    publisher: {
      "@type": "Organization",
      name: "Strikora",
      url: "https://strikora.in",
      logo: {
        "@type": "ImageObject",
        url: "https://strikora.in/og-image.png",
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `https://strikora.in/blogs/${post.slug}`,
    },
  }

  const shareUrl = `https://strikora.in/blogs/${post.slug}`
  const shareText = `${post.title} - Strikora Blog`

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
        <Breadcrumbs items={breadcrumbItems} />
        <article className="mt-6">
          <h1 className="text-3xl font-black tracking-tight text-white mb-4">{post.title}</h1>
          <div className="flex items-center gap-4 text-sm text-slate-400 mb-6 border-b border-white/10 pb-4">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/10 bg-[#080f15] text-orange-400 text-xs font-medium uppercase tracking-wider">
              {post.category}
            </span>
            <span>{new Date(post.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
            <span>· {post.readTime}</span>
          </div>
          <div className="prose prose-slate prose-white max-w-none">
            <p className="text-lg text-slate-300 mb-6 leading-relaxed">{post.description}</p>
            <div dangerouslySetInnerHTML={{ __html: post.content }} />
          </div>
          <div className="mt-10 pt-8 border-t border-white/10">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-400 mb-4">Share this article</h2>
            <div className="flex gap-3">
              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                aria-label="Share on Facebook"
              >
                <Share className="h-4 w-4" />
              </a>
              <a
                href={`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                aria-label="Share on X"
              >
                <Share className="h-4 w-4" />
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                aria-label="Share on WhatsApp"
              >
                <Share className="h-4 w-4" />
              </a>
              <button
                className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                aria-label="Copy link"
                onClick={() => {
                  navigator.clipboard.writeText(shareUrl)
                }}
              >
                <Share className="h-4 w-4" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}