"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface BreadcrumbItem {
  label: string
  href: string
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  const pathname = usePathname()

  return (
    <nav className="hidden sm:block" aria-label="Breadcrumb">
      <ol className="flex items-center gap-1 text-xs text-slate-500 sm:text-sm">
        {items.map((item, index) => {
          const isLast = index === items.length - 1
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
          return (
            <li key={item.href} className="flex items-center">
              {index > 0 && (
                <ChevronRight className="h-3 w-3 mx-1" />
              )}
              {isLast || isActive ? (
                <span className="text-slate-700 font-medium">{item.label}</span>
              ) : (
                <Link href={item.href} className="hover:text-orange-600 transition-colors">
                  {item.label}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}