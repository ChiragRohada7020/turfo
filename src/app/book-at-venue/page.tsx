"use client"

import { useState, useMemo, useEffect } from "react"
import { useSession, signOut } from "next-auth/react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ChevronDown, Menu, Search as SearchIcon, Users, LogOut, Home, CalendarDays, Ticket, ShieldCheck, Trophy, Gift, Wallet, Bell, Zap, MapPin } from "lucide-react"
import { formatCurrency } from "@/lib/utils"
import { trpc } from "@/lib/trpc"
import { Sidebar } from "@/components/layout/Sidebar"
import { toast } from "@/hooks/use-toast"

function getSportCards(facility: any): { sport: string; price: number; courtName: string; courtId: string }[] {
  const cards: { sport: string; price: number; courtName: string; courtId: string }[] = []
  facility.courts?.forEach((court: any) => {
    const price = court.pricingRules?.length > 0
      ? Math.min(...court.pricingRules.map((p: any) => p.pricePerHour))
      : (facility.minPrice || 0)
    cards.push({ sport: court.sportType, price: price || 0, courtName: court.name, courtId: court.id })
  })
  return cards
}

export default function BookAtVenuePage() {
  const { data: session } = useSession()
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState("")
  const [activeFilter, setActiveFilter] = useState("All Sports")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [geoCity, setGeoCity] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("bav_city") || "" : ""))
  const [geoCoords, setGeoCoords] = useState<{lat:number;lng:number}|null>(null)
  const [duration, setDuration] = useState(60)
  const [result, setResult] = useState<any>(null)
  const today = new Date().toISOString().slice(0, 10)
  const [error, setError] = useState("")
  const [pending, setPending] = useState<any>(null)
  const [slotsCourt, setSlotsCourt] = useState<any>(null)

  const { data: profile } = trpc.auth.getProfile.useQuery(undefined, { enabled: !!session })
  const updateProfile = trpc.auth.updateProfile.useMutation()
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(async (pos) => {
      setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude })
      try { localStorage.setItem("bav_coords", JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude })) } catch {}
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&accept-language=en`)
        const data = await res.json()
        const addr = data?.address || {}
        const rawCity = addr.city || addr.town || addr.village || addr.state_district || addr.county
        const detected = rawCity ? rawCity.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : rawCity
        if (detected) { setGeoCity(detected); try { localStorage.setItem("bav_city", detected) } catch {}; try { await updateProfile.mutateAsync({ city: detected }) } catch {} }
      } catch {}
    }, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 })
  }, [])
  const { data: sportTypesData } = trpc.facilities.sportTypes.useQuery()
  const { data: unreadNotifications } = trpc.notifications.list.useQuery({ isRead: false, limit: 1 }, { enabled: !!session })
  const city = geoCity || profile?.city || ""
  const rawLat = geoCoords?.lat ?? profile?.latitude ?? null
  const rawLng = geoCoords?.lng ?? profile?.longitude ?? null
  const lat = (rawLat && rawLat !== 0) ? rawLat : null
  const lng = (rawLng && rawLng !== 0) ? rawLng : null
  const isOwner = session?.user?.role === "OWNER"
  const ownerFacilities = trpc.facilities.myFacilities.useQuery(undefined, { enabled: !!session && isOwner })
  const publicFacilities = trpc.facilities.list.useQuery({ ...(city ? { city } : {}), ...(lat != null ? { latitude: lat } : {}), ...(lng != null ? { longitude: lng } : {}), radiusKm: 1, venueOnly: true, page: 1, limit: 20 }, { enabled: !!session && !isOwner && lat != null && lng != null })
  const ownerFacilitiesFiltered = (ownerFacilities.data || []).filter((f: any) => {
    if (f.latitude == null || f.longitude == null || (f.latitude === 0 && f.longitude === 0)) return false
    if (lat == null || lng == null) return false
    const toRad = (d: number) => (d * Math.PI) / 180
    const R = 6371
    const dLat = toRad(f.latitude - lat)
    const dLon = toRad(f.longitude - lng)
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat)) * Math.cos(toRad(f.latitude)) * Math.sin(dLon / 2) ** 2
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    return R * c <= 1
  })
  const facilitiesData = isOwner ? { facilities: ownerFacilitiesFiltered } : publicFacilities.data

  const slotsQuery = trpc.courts.availability.useQuery({ courtId: slotsCourt?.courtId || "", date: today }, { enabled: !!slotsCourt })
  const walkIn = trpc.bookings.walkIn.useMutation({
    onSuccess: (data) => { setResult(data); setError(""); setPending(null); toast({ title: "Booking successful", description: `Booked from ${new Date(data.startTime).toLocaleTimeString()} to ${new Date(data.endTime).toLocaleTimeString()}` }) },
    onError: (e) => { setError(e.message); toast({ title: "Not available", description: e.message, variant: "destructive" }) },
  })

  const sportFilters = ["All Sports", ...(sportTypesData?.map((s: any) => String(s.sport).replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c: string) => c.toUpperCase())) ?? [])]

  const allTurfs = (facilitiesData ? facilitiesData.facilities : []) as any[]

  const filteredTurfs = useMemo(() => {
    let result = allTurfs
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      result = result.filter((t: any) =>
        t.name?.toLowerCase().includes(q) ||
        t.city?.toLowerCase().includes(q) ||
        t.sportTypes?.some((s: string) => s.toLowerCase().includes(q))
      )
    }
    if (activeFilter !== "All Sports") {
      const norm = (s: string) => s.toLowerCase().replace(/_/g, " ")
      result = result.filter((t: any) =>
        t.sportTypes?.some((s: string) => norm(s) === norm(activeFilter))
      )
    }
    return result
  }, [allTurfs, searchQuery, activeFilter])

  if (!session) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white flex items-center justify-center px-4 py-12">
        <Card className="bg-[#131C2E] border border-white/10 rounded-3xl shadow-xl">
          <CardContent className="p-6 sm:p-8 text-center">
            <h1 className="text-2xl font-black tracking-tight mb-2">Book at Venue</h1>
            <p className="text-sm text-slate-500 mb-6">Please sign in to book at a venue.</p>
            <Link href="/auth/login?callbackUrl=/book-at-venue"><Button className="w-full h-12 bg-orange-500 font-bold text-white rounded-xl">Sign In</Button></Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="min-h-screen md:pl-[262px]">
        <header className="sticky top-0 z-20 flex h-[64px] items-center gap-3 border-b border-white/[0.08] bg-[#080f15]/95 px-4 backdrop-blur-xl sm:px-6">
          <button onClick={() => setSidebarOpen(true)} aria-label="Open menu" className="rounded-lg border border-white/10 p-2 text-slate-300 md:hidden">
            <Menu className="h-5 w-5" />
          </button>
          <div className="hidden shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-[#121c25] px-3 py-2 text-sm text-slate-300 sm:flex">
            <MapPin className="h-4 w-4" />
            {profile?.city ? `${profile.city}${profile?.state ? ", " + profile.state : ""}` : "Set location"}
            <ChevronDown className="h-4 w-4 text-slate-500" />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-400">Duration (min)</label>
              <input type="number" value={duration} onChange={(e) => setDuration(Number(e.target.value))} min={30} max={240} step={30} className="w-20 rounded-lg border border-white/10 bg-[#121b24] px-2 py-1 text-sm text-white" />
            </div>
            {lat != null && lng != null && <span className="text-[10px] text-slate-500 hidden sm:inline">📍 {lat.toFixed(4)}, {lng.toFixed(4)}</span>}
          </div>
          <Link href="/notifications" aria-label="Notifications" className="relative rounded-full border border-white/10 bg-[#121b24] p-2.5 text-slate-300">
            <Bell className="h-4 w-4" />
            {(unreadNotifications?.total ?? 0) > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex shrink-0 items-center gap-2 rounded-xl p-1.5 hover:bg-[#131C2E]/5">
                <Avatar className="h-9 w-9 border border-white/10">
                  <AvatarImage src={session.user?.image || ""} alt={session.user?.name || "User"} />
                  <AvatarFallback className="bg-orange-400 font-bold text-black">{(session.user?.name || "U")[0]?.toUpperCase()}</AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="border-white/10 bg-[#111a22] text-white">
              <DropdownMenuItem>{session.user?.email || "Account"}</DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#131C2E]/10" />
              <DropdownMenuItem onClick={() => signOut({ callbackUrl: "/" })}>
                <LogOut className="mr-2 h-4 w-4" /> Sign Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="mx-auto max-w-[1800px] space-y-6 p-4 sm:p-6 xl:p-8">
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-[#17233A]">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_50%,rgba(249,115,22,0.22),transparent_55%),linear-gradient(110deg,rgba(11,16,32,0.92),rgba(32,37,65,0.72),rgba(11,16,32,0.88))]" />
            <div className="absolute inset-0 opacity-20 bg-[linear-gradient(90deg,transparent_49%,rgba(255,255,255,0.08)_50%,transparent_51%)]" />
            <div className="relative flex flex-wrap items-center justify-between gap-6 p-6 sm:p-9">
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
                  <CalendarDays className="h-4 w-4" /> Book at Venue
                </div>
                <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                  Book <span className="text-orange-400">at Venue</span>
                </h1>
                <p className="mt-2 text-sm text-slate-300 sm:text-base">Walk in and book a court starting now.</p>
              </div>
            </div>
          </section>

          {result && (
            <div className="rounded-2xl border border-lime-400/30 bg-[#131C2E] p-4">
              <p className="font-bold text-lime-300">Booked!</p>
              <p className="text-sm text-slate-300">Start: {new Date(result.startTime).toLocaleTimeString()} · End: {new Date(result.endTime).toLocaleTimeString()}</p>
              <p className="text-sm text-slate-300">Duration: {result.duration} min · Amount: ₹{Number(result.totalPrice).toFixed(2)}</p>
              <Button className="mt-3" onClick={() => setResult(null)}>Book Another</Button>
            </div>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}

          {slotsCourt && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#131C2E] p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                <h3 className="text-xl font-bold text-orange-400">Slots — {slotsCourt.courtName}</h3>
                <p className="text-sm text-slate-400">{slotsCourt.facilityName}</p>
                {slotsQuery.isLoading && <p className="text-sm text-slate-400">Loading slots...</p>}
                {!slotsQuery.isLoading && (
                  <>
                    <div>
                      <p className="text-sm font-semibold text-slate-300 mb-1">Available</p>
                      <div className="flex flex-wrap gap-2">
                        {(slotsQuery.data?.slots || []).map((sl: any, i: number) => (
                          <span key={i} className="rounded-lg bg-lime-500/20 text-lime-300 px-2 py-1 text-xs">{sl.startTime || sl.start} - {sl.endTime || sl.end}</span>
                        ))}
                        {(slotsQuery.data?.slots || []).length === 0 && <span className="text-xs text-slate-500">None</span>}
                      </div>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-300 mb-1">Booked</p>
                      <div className="flex flex-wrap gap-2">
                        {(slotsQuery.data?.booked || []).map((b: any, i: number) => (
                          <span key={i} className="rounded-lg bg-red-500/20 text-red-300 px-2 py-1 text-xs">{new Date(b.start).toLocaleTimeString()} - {new Date(b.end).toLocaleTimeString()}</span>
                        ))}
                        {(slotsQuery.data?.booked || []).length === 0 && <span className="text-xs text-slate-500">None</span>}
                      </div>
                    </div>
                  </>
                )}
                <Button className="w-full" onClick={() => setSlotsCourt(null)}>Close</Button>
              </div>
            </div>
          )}

          {pending && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#131C2E] p-6 space-y-4">
                <h3 className="text-xl font-bold text-orange-400">Confirm Booking</h3>
                <p className="text-sm text-slate-300">Venue: {pending.facility.name}</p>
                <p className="text-sm text-slate-300">Court: {pending.card.courtName}</p>
                <p className="text-sm text-slate-300">Sport: {pending.card.sport}</p>
                <div className="space-y-2">
                  <p className="text-sm text-slate-400">Duration</p>
                  <div className="flex gap-2">
                    {[30, 60].map((m) => (
                      <button key={m} onClick={() => setPending({ ...pending, duration: m })} className={pending.duration === m ? "flex-1 rounded-xl bg-orange-400 text-black font-bold py-2" : "flex-1 rounded-xl border border-white/10 bg-[#121b24] text-slate-300 py-2"}>
                        {m} min
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-300">Start: {new Date().toLocaleTimeString()}</p>
                <p className="text-sm text-slate-300">End: {new Date(Date.now() + pending.duration * 60000).toLocaleTimeString()}</p>
                <p className="text-sm text-lime-300 font-bold">Amount: ₹{((pending.card.price * pending.duration) / 60).toFixed(2)}</p>
                <div className="flex gap-3 pt-2">
                  <Button variant="outline" className="flex-1" onClick={() => setPending(null)}>Cancel</Button>
                  <Button className="flex-1 bg-orange-400 font-bold text-black hover:bg-orange-300" disabled={walkIn.isPending} onClick={async () => {
                    if (typeof navigator === "undefined" || !navigator.geolocation) { toast({ title: "Error", description: "Geolocation not supported", variant: "destructive" }); return }
                    navigator.geolocation.getCurrentPosition((pos) => {
                      walkIn.mutate({ facilityId: pending.facility.id, durationMinutes: pending.duration, latitude: pos.coords.latitude, longitude: pos.coords.longitude })
                    }, (err) => {
                      toast({ title: "Error", description: err?.message || "Could not get location", variant: "destructive" })
                    }, { enableHighAccuracy: true, timeout: 15000 })
                  }}>
                    {walkIn.isPending ? "Booking..." : "Start Now"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="mb-4 flex items-center gap-3">
            <div className="relative flex-1 max-w-lg">
              <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search turfs, sports, or locations..."
                className="h-10 w-full rounded-xl border border-white/10 bg-[#121b24] pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-orange-400/50"
              />
            </div>
          </div>

          <div className="mb-4 flex items-center gap-2 flex-wrap">
            {sportFilters.map((sport) => (
              <button
                key={sport}
                onClick={() => setActiveFilter(sport)}
                className={
                  activeFilter === sport
                    ? "shrink-0 rounded-full border border-orange-400 bg-orange-400 text-black px-4 py-2 text-xs font-semibold transition"
                    : "shrink-0 rounded-full border border-white/10 bg-[#111a22] text-slate-300 px-4 py-2 text-xs font-semibold transition hover:border-white/20 hover:text-white"
                }
              >
                {sport}
              </button>
            ))}
          </div>

          {filteredTurfs.map((facility: any) => {
            const sportCards = getSportCards(facility).filter((card: any) =>
              activeFilter === "All Sports" || card.sport.toLowerCase().replace(/_/g, " ") === activeFilter.toLowerCase().replace(/_/g, " ")
            )
            if (sportCards.length === 0) return null
            return (
              <div key={facility.id} className="mb-6">
                <div className="flex items-center gap-2 mb-3">
                  <h3 className="text-xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-lime-300 via-emerald-300 to-cyan-300">{facility.name}</h3>
                  <span className="text-xs text-slate-500">{facility.city}, {facility.state}</span>
                  {facility.avgRating > 0 && (
                    <span className="text-xs text-amber-300 ml-auto">★ {facility.avgRating.toFixed(1)} ({facility.reviewCount})</span>
                  )}
                </div>
                <div className="flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                  {sportCards.map((card, idx) => (
                    <div key={idx} className="min-w-[280px] shrink-0 group overflow-hidden rounded-2xl border-white/10 bg-[#111a22] transition hover:-translate-y-1 hover:border-orange-400/30 sm:min-w-0">
                      <div className="relative h-40 overflow-hidden bg-[#1a3027]">
                        {facility.images?.[0] ? <img src={facility.images[0]} alt={facility.name} className="absolute inset-0 h-full w-full object-cover object-center transition duration-500 group-hover:scale-105" /> : null}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute top-2 left-2 px-2 py-1 rounded bg-orange-400 text-black text-xs font-bold">{card.sport.replace(/_/g, " ")}</div>
                      </div>
                      <div className="p-4">
                        <p className="text-sm text-slate-400">{card.courtName}</p>
                        <div className="mt-3 flex items-center justify-between">
                          {card.price ? <p className="text-lg font-bold text-lime-300">{formatCurrency(card.price)}<span className="text-xs font-normal text-slate-500"> /hr</span></p> : null}
                          <div className="flex gap-2">
                            <Button size="sm" className="rounded-lg bg-blue-500 font-bold text-white hover:bg-blue-400" onClick={(e) => { e.stopPropagation(); setSlotsCourt({ courtId: card.courtId, courtName: card.courtName, facilityName: facility.name }) }}>
                              Slots
                            </Button>
                            <Button size="sm" className="rounded-lg bg-orange-400 font-bold text-black hover:bg-orange-300 px-6" onClick={() => setPending({ facility, card, duration })}>
                              Book at Venue
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}

          {filteredTurfs.length === 0 && (
            <div className="text-center py-16">
              <MapPin className="w-16 h-16 text-slate-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">{lat != null && lng != null ? "No venues found within 1 km" : "Location required"}</h3>
              <p className="text-slate-400 mb-6">{lat != null && lng != null ? "Try moving closer to a venue." : "Please enable location access to see nearby venues."}</p>
              {profile?.latitude && profile?.longitude && lat == null && (
                <Button className="bg-orange-400 text-black font-bold" onClick={() => setGeoCoords({ lat: profile.latitude!, lng: profile.longitude! })}>Use registered location</Button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
