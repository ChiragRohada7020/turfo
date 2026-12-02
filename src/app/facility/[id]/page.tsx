"use client"

import { useState, useEffect, useMemo, Suspense } from "react"
import { useParams, useSearchParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Breadcrumbs } from "@/components/layout/Breadcrumbs"
import { Share } from "lucide-react"
import {
  MapPin,
  Clock,
  Star,
  ChevronLeft,
  ChevronRight,
  Heart,
  Share2,
  Calendar,
  X,
  Check,
  Building2,
  Users,
  Trophy,
  Gift,
  Ticket,
  Home,
  Bell,
  Sun,
  Droplets,
  Wifi,
  Coffee,
  PlusCircle,
  Loader2,
  User,
  MessageCircle,
  Edit,
} from "lucide-react"
import { formatDate, cn, formatCurrency } from "@/lib/utils"
import { trpc } from "@/lib/trpc"
import { BookingModal } from "@/components/facility/BookingModal"
import { FacilitySkeleton } from "@/components/facility/FacilitySkeleton"
import { Sidebar } from "@/components/layout/Sidebar"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const AMENITY_ICONS: Record<string, any> = {
  parking: Building2,
  lights: Sun,
  changing_room: Building2,
  drinking_water: Droplets,
  wifi: Wifi,
  cafeteria: Coffee,
  first_aid: PlusCircle,
  shower: Droplets,
}
function FacilityDetailInner() {
  const params = useParams()
  const searchParams = useSearchParams()
  const { data: session } = useSession()
  const facilityId = params.id as string
  const sportParam = (searchParams.get("sport") || "").toUpperCase().replace(/ /g, "_")
  const courtParam = searchParams.get("court") || ""
  const bookMode = searchParams.get("book") === "1"

  const [selectedDate, setSelectedDate] = useState(new Date())
  const [selectedCourtId, setSelectedCourtId] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<{ start: string; end: string; price: number } | null>(null)
  const [activeImageIndex, setActiveImageIndex] = useState(0)
  const [showBookingModal, setShowBookingModal] = useState(false)
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewComment, setReviewComment] = useState("")
  const [reviewBookingId, setReviewBookingId] = useState<string | null>(null)

  const { data: facility, isLoading: facilityLoading } = trpc.facilities.get.useQuery({ id: facilityId }, { refetchOnMount: "always" })
  const { data: relatedData } = trpc.facilities.list.useQuery({ city: facility?.city, limit: 5 }, { enabled: !!facility?.city })
  const { data: facilityReviews } = trpc.reviews.getByFacility.useQuery({ facilityId, page: 1, limit: 10 }, { enabled: !!facilityId })
  const { data: myBookings } = trpc.bookings.myBookings.useQuery({ status: "COMPLETED", page: 1, limit: 50 })
  const eligibleBookings = (myBookings?.bookings || []).filter((b: any) => b.facility?.id === facilityId && !b.review)
  const isOwner = !!session?.user?.id && facility?.ownerId === session.user.id
  const courtForQuery = selectedCourtId || ""
const { data: availability, isLoading: availabilityLoading, refetch: refetchAvailability } = trpc.courts.availability.useQuery(
    { courtId: selectedCourtId || "", date: selectedDate.toISOString().split("T")[0] },
    { enabled: !!selectedCourtId }
  )

  // Refetch availability when booking modal closes
  useEffect(() => {
    if (!showBookingModal) {
      refetchAvailability()
    }
  }, [showBookingModal, refetchAvailability])

  // Refetch availability when page becomes visible (user returns from payment)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refetchAvailability()
        fetch("/api/bookings/cleanup", { method: "POST" }).catch(() => {})
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange)
  }, [refetchAvailability])

  const utils = trpc.useUtils()
  const createReview = trpc.reviews.create.useMutation({
    onSuccess: () => {
      setReviewDialogOpen(false)
      setReviewRating(5)
      setReviewComment("")
      setReviewBookingId(null)
      utils.reviews.getByFacility.invalidate({ facilityId })
      utils.bookings.myBookings.invalidate()
    },
    onError: (e) => {
      console.error("Review failed:", e)
    },
  })

  const courts = useMemo(
    () => facility?.courts || [],
    [facility]
  )
  const images = facility?.images || []

  const selectedCourt = courts.find((c: any) => c.id === selectedCourtId) || courts[0]
  // Calculate price based on selected time (dynamic pricing)
  const getPriceForTime = (timeStr: string) => {
    const rules = selectedCourt?.pricingRules?.length > 0
      ? selectedCourt.pricingRules
      : (facility?.pricingRules || [])
    if (rules.length === 0) {
      return facility?.minPrice ?? 0
    }
    const [h, m] = timeStr.split(":").map(Number)
    const mins = h * 60 + m
    const dayOfWeek = selectedDate.getDay()
    const matchingRules = rules.filter((r: any) => {
      const [sh, sm] = r.startTime.split(":").map(Number)
      const [eh, em] = r.endTime.split(":").map(Number)
      const startMins = sh * 60 + sm
      const endMins = eh * 60 + em
      return r.dayOfWeek.includes(dayOfWeek) && mins >= startMins && mins < endMins
    })
    const applicable = matchingRules.sort((a: any, b: any) => {
      const aDur = (parseInt(a.endTime.split(":")[0]) * 60 + parseInt(a.endTime.split(":")[1])) - (parseInt(a.startTime.split(":")[0]) * 60 + parseInt(a.startTime.split(":")[1]))
      const bDur = (parseInt(b.endTime.split(":")[0]) * 60 + parseInt(b.endTime.split(":")[1])) - (parseInt(b.startTime.split(":")[0]) * 60 + parseInt(b.startTime.split(":")[1]))
      return aDur - bDur
    })[0]
    return applicable?.pricePerHour ?? rules[0]?.pricePerHour ?? facility?.minPrice ?? 0
  }

  const slotPrice = selectedSlot?.price ?? getPriceForTime(selectedSlot?.start || "06:00")

  const availableSlotKeys = new Set<string>()
  if (availability?.slots) {
    availability.slots.forEach((s: any) => {
      availableSlotKeys.add(`${s.startTime}-${s.endTime}`)
    })
  }

  useEffect(() => {
    if (courts.length === 0) return
    if (courtParam && courts.some((c: any) => c.id === courtParam) && !selectedCourtId) {
      setSelectedCourtId(courtParam)
    } else if (!selectedCourtId) {
      setSelectedCourtId(courts[0].id)
    }
  }, [courts, courtParam])

  useEffect(() => {
    setSelectedSlot(null)
  }, [selectedCourtId, selectedDate])

  if (facilityLoading) return <FacilitySkeleton />
  if (!facility) {
    return (
      <div className="min-h-screen bg-[#070d12] flex items-center justify-center px-4 text-white">
        <div className="max-w-md p-8 bg-[#111a22] border border-white/10 rounded-2xl text-center">
          <h1 className="text-2xl font-bold mb-4">Facility Not Found</h1>
          <Link href="/search"><Button>Back to Search</Button></Link>
        </div>
      </div>
    )
  }

  const isOwnerOrAdmin = session?.user?.role === "OWNER" || session?.user?.role === "ADMIN"
  if (!facility.owner?.isVerified && !isOwnerOrAdmin) {
    return (
      <div className="min-h-screen bg-[#070d12] flex items-center justify-center px-4 text-white">
        <div className="max-w-md p-8 bg-[#111a22] border border-white/10 rounded-2xl text-center">
          <h1 className="text-2xl font-bold mb-4">Facility Not Available</h1>
          <p className="text-sm text-slate-400 mb-4">This facility is not yet verified and is not available for booking.</p>
          <Link href="/search"><Button>Back to Search</Button></Link>
        </div>
      </div>
    )
  }

  const avgRating = facility.avgRating || 0
  const reviewCount = facility.reviewCount || 0
  const sportLabel = sportParam ? sportParam.replace(/_/g, " ") : facility.sportTypes?.[0]?.replace(/_/g, " ") || "Pickleball"

  const goDay = (delta: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + delta)
    setSelectedDate(d)
  }

  const isToday = (d: Date) => d.toDateString() === new Date().toDateString()

  const dateOptions = []
  for (let i = 0; i < 7; i++) {
    const d = new Date()
    d.setDate(d.getDate() + i)
    dateOptions.push(d)
  }

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session as any} />

      <div className="md:pt-0 md:pl-[262px] pb-20 md:pb-0">
        <header className="sticky top-0 z-20 bg-[#070d12]/80 backdrop-blur border-b border-white/10 px-4 py-3 pl-14 md:pl-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Button variant="outline" size="sm" asChild className="border-white/10 text-white px-2 shrink-0">
                <Link href="/search"><span>←</span></Link>
              </Button>
              <span className="text-xs text-lime-400 font-semibold truncate">{facility.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/10 bg-[#080f15] px-3 py-1.5 text-xs text-slate-300">
                <MapPin className="h-3 w-3" /> {facility?.city || "Location"}
              </div>
              <Link href="/notifications" className="inline-flex items-center justify-center rounded-lg border border-white/10 text-slate-300 hover:text-white h-8 w-8">
                <Bell className="h-4 w-4" />
              </Link>
              <Link href="/dashboard/settings" className="inline-flex items-center justify-center rounded-full border border-white/10 bg-[#182238] h-8 w-8 text-slate-300 hover:text-white">
                <User className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        <div className="px-4 py-6 md:px-8">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Search", href: "/search" },
              { label: facility.city, href: `/search?city=${encodeURIComponent(facility.city)}` },
              { label: facility.name, href: `/facility/${facility.id}` },
            ]}
          />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "SportsActivityLocation",
                name: facility.name,
                url: `https://strikora.in/facility/${facility.id}`,
                image: facility.images?.[0] || null,
                address: {
                  "@type": "PostalAddress",
                  streetAddress: facility.address,
                  addressLocality: facility.city,
                  addressRegion: facility.state,
                  addressCountry: facility.country || "IN",
                  postalCode: facility.postalCode,
                },
                geo: {
                  "@type": "GeoCoordinates",
                  latitude: facility.latitude,
                  longitude: facility.longitude,
                },
                telephone: facility.contactPhone || facility.whatsappNumber || undefined,
                description: facility.description,
                sports: facility.sportTypes?.join(", ") || "",
                openingHoursSpecification: {
                  "@type": "OpeningHoursSpecification",
                  opens: facility.openTime || "06:00",
                  closes: facility.closeTime || "22:00",
                },
                amenityFeature: (facility.amenities || []).map((a) => ({
                  "@type": "LocationFeatureSpecification",
                  name: a,
                })),
              }),
            }}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <main className="lg:col-span-7 space-y-6">
              {!bookMode && (
                <>
              {/* Image Gallery */}
              <div className="relative group rounded-2xl overflow-hidden border border-white/10 bg-[#080f15]">
                <div className="relative h-[420px] w-full" onTouchStart={(e) => { (window as any)._touchStartX = e.touches[0].clientX }} onTouchEnd={(e) => { const sx = (window as any)._touchStartX; const ex = e.changedTouches[0].clientX; if (sx == null) return; const dx = ex - sx; if (Math.abs(dx) > 50) { if (dx < 0) setActiveImageIndex((i) => (i === images.length - 1 ? 0 : i + 1)); else setActiveImageIndex((i) => (i === 0 ? images.length - 1 : i - 1)); } (window as any)._touchStartX = null; }}>
                  {images.length > 0 ? (
                    <>
                      <img
                        key={activeImageIndex}
                        src={images[activeImageIndex]}
                        alt={`${facility.name} - ${facility.sportTypes?.map((s: string) => s.replace(/_/g, " ")).join(", ") || "sports"} turf in ${facility.city}, ${facility.state}, image ${activeImageIndex + 1} of ${images.length}`}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div className="absolute bottom-4 right-4 z-10 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur text-xs font-medium text-white">
                        {activeImageIndex + 1} / {images.length}
                      </div>
                      {images.length > 1 && (
                        <>
                          <button
                            onClick={() => setActiveImageIndex((i) => (i === 0 ? images.length - 1 : i - 1))}
                            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 p-3 bg-black/70 backdrop-blur rounded-full hover:bg-black/90"
                            aria-label="Previous"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => setActiveImageIndex((i) => (i === images.length - 1 ? 0 : i + 1))}
                            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 p-3 bg-black/70 backdrop-blur rounded-full hover:bg-black/90"
                            aria-label="Next"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </button>
                        </>
                      )}


                    </>
                  ) : (
                    <div className="h-full flex items-center justify-center"><span className="text-6xl">🏟️</span></div>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="flex gap-1 px-4 py-3 overflow-x-auto scrollbar-hidden">
                    {images.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImageIndex(i)}
                        className={cn(
                          "shrink-0 w-12 h-12 rounded-lg border overflow-hidden",
                          i === activeImageIndex ? "border-lime-400" : "border-white/10"
                        )}
                      >
                        <img src={images[i]} alt={`${facility.name} thumbnail ${i + 1}`} className="absolute inset-0 h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
               </div>
                </>
              )}

              {!bookMode && (
                <>
                <h1 className="text-3xl font-bold tracking-tight">{facility.name}</h1>

                <div className="flex flex-wrap items-center gap-3 mt-2">
                <Button asChild size="sm" className="rounded-lg bg-orange-400 font-bold text-black hover:bg-orange-300">
                  <a href={(facility.owner?.latitude && facility.owner?.longitude) ? `https://www.google.com/maps/dir/?api=1&destination=${facility.owner.latitude},${facility.owner.longitude}` : (facility.latitude && facility.longitude ? `https://www.google.com/maps/dir/?api=1&destination=${facility.latitude},${facility.longitude}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent((facility.address || "") + ", " + (facility.city || ""))}`)} target="_blank" rel="noopener noreferrer">
                    <MapPin className="mr-1.5 h-4 w-4" /> Directions
                  </a>
                </Button>
                  <span className="flex items-center gap-1 text-sm text-slate-400"><Clock className="w-4 h-4" /> Open: 6:00 AM – 12:00 AM</span>
                  <span className="flex items-center gap-1 text-sm text-slate-400"><Star className="w-4 h-4 fill-yellow-400 text-yellow-400" /><span className="font-medium">{avgRating.toFixed(1)}</span> ({reviewCount} reviews)</span>
                </div>
                <div className="flex gap-2 mt-3">
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://strikora.in/facility/${facility.id}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                    aria-label="Share on Facebook"
                  >
                    <Share className="h-4 w-4" />
                  </a>
                  <a
                    href={`https://x.com/intent/tweet?text=${encodeURIComponent(`Check out ${facility.name} in ${facility.city} - Book on Strikora`)}&url=${encodeURIComponent(`https://strikora.in/facility/${facility.id}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                    aria-label="Share on X"
                  >
                    <Share className="h-4 w-4" />
                  </a>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`Check out ${facility.name} in ${facility.city} - Book on Strikora: https://strikora.in/facility/${facility.id}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center w-9 h-9 rounded-xl border border-white/10 bg-[#080f15] hover:bg-white/5 hover:text-white transition-colors"
                    aria-label="Share on WhatsApp"
                  >
                    <Share className="h-4 w-4" />
                  </a>
                </div>
               </>
             )}

              {/* Available Sports */}
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Available Sports at this Turf</p>
                <div className="flex gap-2">
                  {facility.sportTypes?.map((sport: string) => (
                    <Badge
                      key={sport}
                      variant={sportParam && sport === sportParam ? "default" : "outline"}
                      className={cn(
                        sportParam && sport === sportParam
                          ? "bg-lime-400 text-black border-lime-400"
                          : "border-white/10 text-slate-300 hover:border-lime-400/50 hover:text-white"
                      )}
                      onClick={() => {
                        const url = new URL(window.location.href)
                        url.searchParams.set("sport", sport.replace(/_/g, " "))
                        window.history.pushState(null, "", url.toString())
                        setSelectedCourtId(courts.find((c: any) => c.sportType === sport)?.id || null)
                        setSelectedSlot(null)
                      }}
                    >
                      {sport.replace(/_/g, " ")}
                    </Badge>
                  ))}
                </div>
              </div>

               {/* Court Info Row */}
               {!bookMode && (
                 <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-xl border border-white/10 bg-[#080f15]">
                   <div className="text-center">
                     <p className="text-xs text-slate-500">Courts</p>
                     <p className="font-semibold text-white">{courts.length} Courts</p>
                   </div>
                   <div className="text-center border-l border-white/10 pl-4">
                     <p className="text-xs text-slate-500">Court Size</p>
                     <p className="font-semibold text-white">{selectedCourt?.dimensions || "—"}</p>
                   </div>
                   <div className="text-center border-l border-white/10 pl-4">
                     <p className="text-xs text-slate-500">Surface</p>
                     <p className="font-semibold text-white">{selectedCourt?.surfaceType?.replace(/_/g, " ") || "—"}</p>
                   </div>
                   <div className="text-center border-l border-white/10 pl-4">
                     <p className="text-xs text-slate-500">Game Type</p>
                     <p className="font-semibold text-white">Singles / Doubles</p>
                   </div>
                 </div>
               )}


              {!bookMode && (
                <>
               {/* FAQ */}
               <div className="mt-8">
                 <h2 className="text-sm font-bold text-white mb-3">Frequently Asked Questions</h2>
                 <div className="grid gap-3">
                   {[
                     {
                       q: `What sports can I play at ${facility.name}?`,
                       a: `You can play ${facility.sportTypes?.map((s: string) => s.replace(/_/g, " ")).join(", ") || "multiple sports"} at ${facility.name} in ${facility.city}.`,
                     },
                     {
                       q: `Where is ${facility.name} located?`,
                       a: `${facility.name} is located at ${facility.address}, ${facility.city}, ${facility.state}.`,
                     },
                     {
                       q: `What are the opening hours of ${facility.name}?`,
                       a: `${facility.name} is open from ${facility.openTime || "06:00"} to ${facility.closeTime || "22:00"}.`,
                     },
                     {
                       q: `How do I book a turf at ${facility.name}?`,
                       a: `Select your sport, pick a date and time slot on Strikora, then pay online to get instant booking confirmation with a QR code.`,
                     },
                     {
                       q: `Does ${facility.name} have parking?`,
                       a: (facility.amenities || []).includes("parking") ? "Yes, parking is available at this facility." : "Parking is not listed as an amenity for this facility.",
                     },
                     {
                       q: `Can I cancel my booking at ${facility.name}?`,
                       a: "Yes, you can cancel or reschedule your booking through Strikora. Check the cancellation policy at the time of booking.",
                     },
                   ].map((faq, idx) => (
                     <div key={idx} className="rounded-lg border border-white/10 bg-[#080f15] p-4">
                       <h3 className="text-sm font-medium text-white mb-1">{faq.q}</h3>
                       <p className="text-sm text-slate-400">{faq.a}</p>
                     </div>
                   ))}
                 </div>
               </div>
               </>
              )}

              {/* Amenities */}
              <div>
                <h2 className="text-sm font-bold text-white mb-3">Amenities</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(facility.amenities || []).map((amenity: string) => {
                    const Icon = AMENITY_ICONS[amenity] || MapPin
                    return (
                      <div key={amenity} className="flex items-center gap-2 p-3 rounded-lg border border-white/10 bg-[#080f15]">
                        <Icon className="h-5 w-5 text-lime-400" />
                        <span className="text-xs text-slate-300 capitalize">{amenity.replace(/_/g, " ")}</span>
                      </div>
                    )
                  })}
                </div>
               </div>

                {/* Courts grid */}
              <div>
                <h2 className="text-sm font-bold text-white mb-3">Select Court</h2>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {courts.map((court: any) => {
                    const active = selectedCourtId === court.id
                    return (
                      <button
                        key={court.id}
                        onClick={() => { setSelectedCourtId(court.id); setSelectedSlot(null) }}
                        className={cn(
                          "shrink-0 w-64 flex items-center gap-3 rounded-xl border p-3 text-left transition",
                          active
                            ? "border-lime-400 bg-[#080f15]"
                            : "border-white/10 bg-[#080f15]/50 hover:border-white/20"
                        )}
                      >
                        <div className="shrink-0 w-10 h-10 rounded bg-[#080f15] flex items-center justify-center border border-white/10">
                          {active ? <Check className="w-5 h-5 text-lime-400" /> : <Users className="w-5 h-5 text-slate-400" />}
                        </div>
                        <div>
                          <p className="font-semibold text-white">{court.name}</p>
                          <p className="text-xs text-slate-500">{court.sportType.replace(/_/g, " ")}</p>
                        </div>
                        <span className="ml-auto text-xs font-bold text-lime-400">
                          from {formatCurrency(Math.min(...(court.pricingRules?.map((r: any) => r.pricePerHour) || [facility.minPrice ?? 0])))}/hr
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>


             </main>

            <aside className="lg:col-span-5">
              <div className="sticky top-5">
                <Card className="bg-[#080f15] border border-white/10 overflow-hidden">
                  <CardContent className="p-4">

                    {/* Select Date */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <button
                          onClick={() => goDay(-7)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          <ChevronLeft className="w-3 h-3 mr-1" /> Prev
                        </button>
                        <span className="text-sm font-medium text-white">{formatDate(selectedDate)}</span>
                        <button
                          onClick={() => goDay(7)}
                          className="text-xs text-slate-400 hover:text-white"
                        >
                          Next <ChevronRight className="w-3 h-3 ml-1" />
                        </button>
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {dateOptions.map((d) => {
                          const selected = d.toDateString() === selectedDate.toDateString()
                          return (
                            <button
                              key={d.toISOString()}
                              onClick={() => setSelectedDate(d)}
                              className={cn(
                                "aspect-square rounded-lg flex flex-col items-center justify-center text-xs transition",
                                selected
                                  ? "bg-lime-400 text-[#070d12] font-bold"
                                  : isToday(d)
                                  ? "border border-white/20 text-slate-300"
                                  : "text-slate-500 hover:text-white hover:bg-white/5"
                              )}
                            >
                              <span>{d.toDateString().slice(0, 3)}</span>
                              <span className="font-medium">{d.getDate()}</span>
                              <span className="text-[10px]">{d.toDateString().slice(4, 7)}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Select Time Slot */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold text-slate-400 uppercase">Select Time Slot</p>
                        <div className="flex gap-1 text-[10px]">
                          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-lime-400" /> Available</span>
                          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-red-500" /> Booked</span>
                        </div>
                      </div>
{availabilityLoading ? (
  <div className="flex items-center gap-2 text-slate-400 text-sm"><Loader2 className="h-4 w-4 animate-spin" /></div>
) : availability?.isBlocked ? (
  <p className="text-slate-400 text-sm">{availability.note || "No slots available on this date."}</p>
) : (
   <div className="space-y-3">
     <div id="slot-grid" className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
      {(() => {
        const ot = facility?.openTime || "06:00"
        const ct = facility?.closeTime || "22:00"
        const [oh, om] = ot.split(":").map(Number)
        const [ch, cm] = ct.split(":").map(Number)
        const s = oh * 60 + om
        let e = ch * 60 + cm
        if (e <= s) e += 24 * 60
        const times = []
        for (let m = s; m < e; m += 30) {
          const hh = String(Math.floor((m % 1440) / 60)).padStart(2, "0")
          const mm = String(m % 60).padStart(2, "0")
          times.push(`${hh}:${mm}`)
        }
         // Helper: convert time string to minutes, treating 00:00 as 24:00 (1440) for end times
     const toSlotMins = (t: string, isEnd = false) => {
       const [h, m] = t.split(":").map(Number)
       const mins = h * 60 + m
       if (isEnd && mins === 0) return 1440
       return mins
     }
          const startIndex = selectedSlot?.start ? times.indexOf(selectedSlot.start) : -1
          return times.map((time, idx) => {
           // Effective minutes: if time < start, it's next day (overnight)
           const effectiveTimeMins = selectedSlot?.start && toSlotMins(time) < toSlotMins(selectedSlot.start) ? toSlotMins(time) + 1440 : toSlotMins(time)
           const isStartSelected = selectedSlot?.start === time
           const isEndSelected = selectedSlot?.end === time
           const isInRange = selectedSlot?.start && selectedSlot?.end && effectiveTimeMins > toSlotMins(selectedSlot.start) && effectiveTimeMins < toSlotMins(selectedSlot.end, true)
           const isBooked = !availability?.slots?.some((s: any) => toSlotMins(s.startTime) <= toSlotMins(time) && toSlotMins(s.endTime, true) > toSlotMins(time)) && !availability?.slots?.some((s: any) => s.startTime === time)
           const isAvailableTime = availability?.slots?.some((s: any) => toSlotMins(s.startTime) <= toSlotMins(time) && toSlotMins(s.endTime, true) > toSlotMins(time)) ?? false
           const now = new Date()
           const selected = new Date(selectedDate)
           const isPastDate = selected.toDateString() !== now.toDateString() ? selected < now : false
           const [th, tm] = time.split(":").map(Number)
           const slotMins = th * 60 + tm
           const nowMins = now.getHours() * 60 + now.getMinutes()
           // Overnight: if a start is selected and time < start, it's next day -> not past
           const isOvernightEnd = !!selectedSlot?.start && toSlotMins(time) < toSlotMins(selectedSlot.start)
           const isPast = isPastDate || (!isOvernightEnd && selected.toDateString() === now.toDateString() && slotMins < nowMins - 15)
           const canSelectAsStart = !selectedSlot?.start || selectedSlot.start === time
           const canSelectAsEnd = selectedSlot?.start && effectiveTimeMins >= toSlotMins(selectedSlot.start) + 30
           const isInBookedRange = !availability?.slots?.some((s: any) => toSlotMins(s.startTime) <= toSlotMins(time) && toSlotMins(s.endTime, true) > toSlotMins(time))
           let wouldOverlapBooked = false
           if (selectedSlot?.start && toSlotMins(time, true) > toSlotMins(selectedSlot.start)) {
             const startMins = toSlotMins(selectedSlot.start)
             const endMins = toSlotMins(time, true)
             for (let m = startMins + 30; m < endMins; m += 30) {
               const hh = String(Math.floor((m % 1440) / 60)).padStart(2, "0")
               const mm = String(m % 60).padStart(2, "0")
               const t = `${hh}:${mm}`
               if (!availability?.slots?.some((s: any) => toSlotMins(s.startTime) <= toSlotMins(t) && toSlotMins(s.endTime, true) > toSlotMins(t))) {
                 const slotExists = availability?.slots?.some((s: any) => s.startTime === t || (toSlotMins(s.startTime) < toSlotMins(t) && toSlotMins(s.endTime, true) > toSlotMins(t)))
                 if (!slotExists) { wouldOverlapBooked = true; break }
               }
             }
           }
           let bgClass = "border-white/10 text-white hover:border-lime-400/50 active:bg-white/5"

           if (isStartSelected || isEndSelected) bgClass = "bg-lime-400 border-lime-400 text-[#070d12] font-bold"
           else if (isInRange) bgClass = "bg-lime-400/20 border-lime-400/30 text-lime-300"
            else if (selectedSlot?.start && (wouldOverlapBooked || !isAvailableTime)) bgClass = "border-red-500/50 text-red-400 bg-red-500/10 cursor-not-allowed"
           else if (!isAvailableTime && !selectedSlot?.start) bgClass = "border-red-500/50 text-red-400 bg-red-500/10 cursor-not-allowed"
           else if (selectedSlot?.start && effectiveTimeMins <= toSlotMins(selectedSlot.start)) bgClass = "border-white/5 text-slate-600 cursor-not-allowed opacity-40"
            else if (!isOwner && selectedSlot?.start && (() => { const sm2 = toSlotMins(selectedSlot.start); let em2 = toSlotMins(time, true); if (em2 <= sm2) em2 += 1440; return (em2 - sm2) > 60 })()) bgClass = "border-white/5 text-slate-600 cursor-not-allowed opacity-40"
            const isDisabled = selectedSlot?.start && selectedSlot.start !== time ? (idx <= startIndex || wouldOverlapBooked || !isAvailableTime || (!isOwner && (() => { const sm2 = toSlotMins(selectedSlot.start); let em2 = toSlotMins(time, true); if (em2 <= sm2) em2 += 1440; return (em2 - sm2) > 60 })())) : !isAvailableTime
           return (
                <button key={time} onClick={() => { 
                  if (selectedSlot?.start === time) { 
                    setSelectedSlot(null); 
                    return; 
                  } 
                  if (!selectedSlot?.start) { 
                    if (!isAvailableTime) return; 
                    setSelectedSlot({ start: time, end: "", price: getPriceForTime(time) }); 
                  } else if (selectedSlot?.start && idx > startIndex) { 
                    setSelectedSlot({ ...selectedSlot, end: time }) 
                  } 
                }} disabled={isDisabled} className={cn("rounded-lg border px-1 py-2 text-[11px] font-medium transition min-h-[36px]", bgClass)}>
               {time}
             </button>
           )
         })
      })()
      }
    </div>
    {selectedSlot?.start && selectedSlot?.end && (
      <div className="p-3 bg-[#17222d] rounded-lg border border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">Duration</span>
          <span className="text-sm font-bold text-white">
            {(() => {
              const [sh, sm] = selectedSlot.start.split(":").map(Number)
              const [eh, em] = selectedSlot.end.split(":").map(Number)
              const startMins = sh * 60 + sm
              let endMins = eh * 60 + em
              if (endMins <= startMins) endMins += 24 * 60
              const mins = endMins - startMins
              return `${mins} mins (${(mins / 60).toFixed(1)} hrs)`
            })()}
          </span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-sm text-slate-400">Price (per hour)</span>
          <span className="text-sm font-bold text-lime-400">{formatCurrency(slotPrice)}/hr</span>
        </div>
        <div className="flex items-center justify-between mt-1">
          <span className="text-sm text-slate-400">Est. Total</span>
          <span className="text-sm font-bold text-lime-400">
            {formatCurrency((() => {
              const [sh, sm] = selectedSlot.start.split(":").map(Number)
              const [eh, em] = selectedSlot.end.split(":").map(Number)
              const startMins = sh * 60 + sm
              let endMins = eh * 60 + em
              if (endMins <= startMins) endMins += 24 * 60
              const mins = endMins - startMins
              return (slotPrice * mins) / 60
            })())}
          </span>
        </div>
        <button
          onClick={() => setSelectedSlot(null)}
          className="mt-2 w-full py-2 rounded-lg border border-white/10 bg-white/5 text-sm text-slate-300 hover:bg-white/10 hover:text-white transition font-medium"
        >
          Reset Selection
        </button>
      </div>
    )}
  </div>
)}
                    </div>

                    {/* Booking Summary */}
                    <div className="border-t border-white/10 pt-4">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-3">Booking Summary</p>
                      <div className="space-y-3">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Sport</span>
                          <span className="text-white">{sportLabel}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Date</span>
                          <span className="text-white">{formatDate(selectedDate)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Time</span>
                          <span className="text-white">{selectedSlot ? `${selectedSlot.start} – ${selectedSlot.end} (${(() => { const [sh,sm]=selectedSlot.start.split(":").map(Number); const [eh,em]=selectedSlot.end.split(":").map(Number); const mins=(eh*60+em)-(sh*60+sm); return `${mins} min` })()})` : "—"}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Court</span>
                          <span className="text-white">{selectedCourt?.name || "—"}</span>
                        </div>
                        <div className="flex justify-between text-sm font-bold">
                          <span className="text-slate-400">Price</span>
                          <span className="text-lime-400">₹{slotPrice}</span>
                        </div>
                      </div>
                       <Button
                         className="w-full bg-lime-400 font-bold text-black hover:bg-lime-300 mt-4"
                         onClick={() => {
                           if (!selectedSlot?.start || !selectedSlot?.end) {
                             document.getElementById("slot-grid")?.scrollIntoView({ behavior: "smooth", block: "center" })
                             return
                           }
                           setShowBookingModal(true)
                         }}
                       >
                        Book Now →
                      </Button>
                    </div>

                    <div className="fixed bottom-16 left-0 right-0 z-50 md:hidden bg-[#070d12]/95 backdrop-blur border-t border-white/10 p-3">
                      <Button
                        className="w-full bg-lime-400 font-bold text-black hover:bg-lime-300"
                        onClick={() => {
                          if (!selectedSlot?.start || !selectedSlot?.end) {
                            document.getElementById("slot-grid")?.scrollIntoView({ behavior: "smooth", block: "center" })
                            return
                          }
                          setShowBookingModal(true)
                        }}
                      >
                        Book Now →
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </aside>
          </div>
        </div>
      </div>

      <div className="md:pl-[262px] px-4 pb-10">
        <h2 className="text-lg font-bold text-white mb-3">Related Venues</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {(relatedData?.facilities || []).filter((f: any) => f.id !== facilityId).slice(0, 4).map((f: any) => (
            <Link key={f.id} href={`/facility/${f.id}`} className="rounded-xl border border-white/10 bg-[#131C2E] p-3 hover:border-orange-400/30">
              <p className="font-semibold text-white">{f.name}</p>
              <p className="text-xs text-slate-400">{f.city}, {f.state}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Reviews Section */}
      <div className="md:pl-[262px] px-4 pb-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-bold text-white mb-1">Reviews ({facilityReviews?.total || 0})</h2>
            {facilityReviews?.total && (
              <p className="text-sm text-slate-400">
                {facility.avgRating?.toFixed(1) || 0} ⭐ ({facility.reviewCount || 0} reviews)
              </p>
            )}
          </div>
          {session && eligibleBookings.length > 0 && !facilityReviews?.reviews?.some((r: any) => r.userId === session.user.id) && (
            <Button
              size="sm"
              className="bg-orange-400 font-bold text-black hover:bg-orange-300"
              onClick={() => setReviewDialogOpen(true)}
            >
              <Edit className="mr-1.5 h-4 w-4" /> Write a Review
            </Button>
          )}
          {session && eligibleBookings.length === 0 && !facilityReviews?.reviews.some((r: any) => r.userId === session.user.id) && (
            <Button size="sm" variant="outline" className="border-white/10 text-white disabled:opacity-50" disabled>
              Complete a booking to review
            </Button>
          )}
        </div>

        {(facilityReviews?.reviews || []).length > 0 ? (
          <div className="space-y-4">
            {(facilityReviews?.reviews as any[]).map((review) => (
              <div key={review.id} className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#182238]">
                    <User className="h-4 w-4 text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{review.user?.name || "Anonymous"}</p>
                    <div className="flex items-center gap-1 text-yellow-400 text-xs">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star key={star} className={`h-3 w-3 ${star <= review.rating ? "fill" : ""}`} />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">{new Date(review.createdAt).toLocaleDateString("en-IN")}</p>
                </div>
                {review.comment && (
                  <p className="text-sm text-slate-300 leading-relaxed">{review.comment}</p>
                )}
              </div>
            ))}
          </div>
        ) : eligibleBookings.length === 0 && session ? (
          <div className="text-center py-8 text-slate-400 text-sm">
            No reviews yet. Be the first to share your experience after booking!
          </div>
        ) : (
          <div className="text-center py-8 text-slate-400 text-sm">
            No reviews yet.
          </div>
        )}
      </div>

      {showBookingModal && selectedCourt && selectedSlot && (
        <BookingModal
          facility={facility}
          courtId={selectedCourt.id}
          date={selectedDate}
          slot={selectedSlot}
          onClose={() => setShowBookingModal(false)}
        />
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogTrigger asChild>
          <button className="hidden" onClick={() => setReviewDialogOpen(true)} />
        </DialogTrigger>
        <DialogContent className="max-w-md bg-[#131C2E] border border-white/10 rounded-2xl shadow-2xl p-6">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">Write a Review</DialogTitle>
            <DialogDescription className="text-slate-400 text-sm">
              Share your experience at {facility?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="pt-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-300">Rating</Label>
              <div className="flex items-center gap-1">
                {[5, 4, 3, 2, 1].map((star) => (
                  <button
                    key={star}
                    onClick={() => setReviewRating(star)}
                    className={`p-1 hover:text-yellow-400 transition-colors text-yellow-400 ${reviewRating >= star ? "fill-yellow-400" : "text-slate-600"}`}
                  >
                    <Star className="h-5 w-5" />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-300">Comment (optional)</Label>
              <Textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Tell others about your experience..."
                className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20 min-h-[80px] rounded-lg"
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium text-slate-300">Booking</Label>
              <Select
                value={reviewBookingId || ""}
                onValueChange={(value) => setReviewBookingId(value || null)}
              >
                <SelectTrigger className="w-full bg-[#0B1020]/50 border-white/10 rounded-lg py-2.5 text-white focus:border-orange-400">
                  <SelectValue placeholder="Select a completed booking" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleBookings.map((b: any) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.court?.name || "Court"} · {new Date(b.startTime).toLocaleDateString("en-IN")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-white/10">
            <Button variant="outline" className="border-white/10 text-white hover:bg-white/5 px-4" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-orange-400 font-bold text-black hover:bg-orange-300 px-6"
              disabled={createReview.isPending || !reviewBookingId}
              onClick={() => {
                if (!reviewBookingId) return
                createReview.mutate({ bookingId: reviewBookingId, rating: reviewRating, comment: reviewComment || undefined })
              }}
            >
              {createReview.isPending ? "Submitting..." : "Submit Review"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function FacilityDetailPage() {
  return (
    <Suspense fallback={<FacilitySkeleton />}>
      <FacilityDetailInner />
    </Suspense>
  )
}
