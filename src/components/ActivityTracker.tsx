"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useSession } from "next-auth/react"

export default function ActivityTracker() {
  const { data: session } = useSession()
  const pathname = usePathname()
  const lastSent = useRef(0)
  const timer = useRef<any>(null)

  const sendPageview = (path: string) => {
    if (!session?.user) return
    if (navigator.doNotTrack === "1") return
    try {
      fetch("/api/activity/pageview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, referrer: document.referrer || null }),
        keepalive: true,
      }).catch(() => {})
    } catch {}
  }

  const sendHeartbeat = () => {
    if (!session?.user) return
    if (document.visibilityState !== "visible") return
    if (navigator.doNotTrack === "1") return
    try {
      fetch("/api/activity/heartbeat", { method: "POST", keepalive: true }).catch(() => {})
    } catch {}
  }

  useEffect(() => {
    if (!session?.user) return
    if (navigator.doNotTrack === "1") return

    // initial pageview
    sendPageview(pathname || "/")

    const hb = setInterval(() => {
      if (document.visibilityState === "visible") sendHeartbeat()
    }, 60000)

    const onVisibility = () => {
      if (document.visibilityState === "visible") sendHeartbeat()
    }
    document.addEventListener("visibilitychange", onVisibility)

    return () => {
      clearInterval(hb)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!session?.user) return
    if (navigator.doNotTrack === "1") return
    // debounced pageview on pathname change
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      sendPageview(pathname || "/")
    }, 2000)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [pathname, session?.user?.id])

  return null
}
