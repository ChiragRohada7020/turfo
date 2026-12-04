"use client"

import { useState, useMemo, useEffect } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Gift,
  Plus,
  Building2,
  Tag,
  Users,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  Clock,
  CalendarDays,
  Menu,
  LogOut,
  User,
  Building,
  BarChart3,
  Activity,
} from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Sidebar } from "@/components/layout/Sidebar"
import { TopNavbar } from "@/modules/shared/components/layout/TopNavbar"
import { formatCurrency, parseNumeric } from "@/lib/utils"
import { trpc } from "@/lib/trpc"
import { toast } from "@/hooks/use-toast"
import {
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  ResponsiveContainer,
} from "recharts"

const STATIC_COLORS = ["#22c55e", "#a855f7", "#3b82f6", "#f59e0b", "#ef4444"]


export default function SponsorDashboardPage() {
  const { data: session, status } = useSession()
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [offerSearch, setOfferSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [newOffer, setNewOffer] = useState({
    title: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: 10,
    minBookingAmount: 0,
    maxDiscount: 0,
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    couponCount: 100,
    validityDays: 30,
    imageUrl: "",
    terms: "",
  })

  function generateOfferCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    let code = "SK"
    for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length))
    return code
  }

  // Initialize with auto-generated code (not editable)
  const [offerCode] = useState<string>(() => generateOfferCode())

  const { data: sponsor } = trpc.sponsors.getByUser.useQuery(undefined, { enabled: !!session?.user?.id })
  const { data: offers, isLoading, refetch } = trpc.offers.myOffers.useQuery()
  const { data: recentRedemptions } = trpc.offers.recentRedemptions.useQuery({ limit: 5 })
  const { data: distributedCoupons } = trpc.offers.distributedCoupons.useQuery({ limit: 10 })
  const { data: couponAnalytics } = trpc.offers.sponsorCouponAnalytics.useQuery({ months: 12 })

  const createOffer = trpc.offers.create.useMutation({
    onSuccess: () => {
      toast({ title: "Offer Created", description: "Your offer is pending admin approval" })
      setShowCreateForm(false)
      setCreateOpen(false)
      refetch()
    },
    onError: (e) => {
      toast({ title: "Error", description: e.message, variant: "destructive" })
    },
  })

  const toggleOffer = trpc.offers.update.useMutation({
    onSuccess: () => refetch(),
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })
  const deleteOffer = trpc.offers.delete.useMutation({
    onSuccess: () => { toast({ title: "Offer deleted" }); refetch() },
    onError: (e) => { toast({ title: "Cannot delete", description: e.message, variant: "destructive" }) },
  })

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const formData = new FormData()
    formData.append("file", file)
    try {
      const res = await fetch("/api/upload/offer-image", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Upload failed")
      setNewOffer((prev) => ({ ...prev, imageUrl: data.url }))
      toast({ title: "Uploaded", description: "Image uploaded" })
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" })
    }
  }

  // All hooks must be called unconditionally before any early returns
  const totalOffers = offers?.length || 0
  const totalDistributed = useMemo(() => offers?.reduce((s, o) => s + Number((o as any).distributedCount || 0), 0) || 0, [offers])
  const totalRedemptions = useMemo(() => offers?.reduce((s, o) => s + Number((o as any).redeemedCount || 0), 0) || 0, [offers])
  const customersGained = useMemo(() => offers?.reduce((s, o) => s + Number((o as any).customersGained || 0), 0) || 0, [offers])

  const distributionData = useMemo(
    () => {
      const sorted = [...(offers || [])].sort((a: any, b: any) => Number((b as any).distributedCount || 0) - Number((a as any).distributedCount || 0))
      return sorted.slice(0, 5).map((o: any) => ({
        name: o.title,
        value: Number((o as any).distributedCount || 0),
      }))
    }, [offers])

  const trendData = useMemo(() => {
    return [...(offers || [])].slice(0, 6).map((o: any) => ({
      name: o.title.length > 12 ? o.title.slice(0, 12) + "…" : o.title,
      customers: Number((o as any).customersGained || 0),
      redemptions: Number((o as any).redeemedCount || 0),
    }))
  }, [offers])

  if (status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-400 border-t-transparent" />
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1020] px-4 text-white">
        <div className="max-w-md w-full bg-[#131C2E] border border-white/10 rounded-2xl p-8 text-center">
          <Building2 className="w-12 h-12 text-orange-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold">Sign In Required</h1>
          <p className="mt-2 text-sm text-slate-400">Please sign in as a sponsor.</p>
          <Link href="/auth/login?callbackUrl=/dashboard/sponsor" className="mt-6 w-full">
            <Button className="w-full bg-orange-400 font-bold text-black hover:bg-orange-300">Sign In</Button>
          </Link>
        </div>
      </div>
    )
  }

  if (!sponsor) {
    return (
      <div className="min-h-screen bg-[#0B1020] text-white">
        <Sidebar session={session} />
        <div className="md:pt-0 md:pl-[262px]">
          <div className="w-full px-6 py-6">
            <div className="text-center py-16">
              <Building2 className="w-16 h-16 text-slate-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium mb-2">No Sponsor Account</h3>
              <p className="text-slate-400 mb-6">Your sponsor account hasn't been set up yet. Contact admin.</p>
            </div>
          </div>
        </div>
      </div>
    )
}

  return (
    <div className="min-h-screen bg-[#0B1020] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="md:pt-0 md:pl-[262px]">
        <TopNavbar onMenuClick={() => setSidebarOpen(true)} />
        <div className="w-full px-6 py-6">
          {/* Header */}
          <section className="relative mb-6 overflow-hidden rounded-3xl border border-white/10 bg-[#17233A]">
            <div className="absolute inset-0 -z-10 bg-cover bg-center opacity-60" style={{ backgroundImage: "url('https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=1800&q=85')" }} />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_50%,rgba(249,115,22,0.22),transparent_55%),linear-gradient(110deg,rgba(11,16,32,0.92),rgba(32,37,65,0.72),rgba(11,16,32,0.88))]" />
            <div className="relative flex flex-wrap items-center justify-between gap-6 p-6 sm:p-9">
               <div className="flex items-center gap-3">
                 <div>
                 <h1 className="text-3xl font-black tracking-tight text-white">{sponsor.name}</h1>
               </div>
               </div>
            <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#182238] px-3 py-2 text-xs text-slate-300 sm:flex">
                <CalendarDays className="h-3 w-3" />
                <span>Last 30 Days</span>
                <span className="ml-2 text-xs text-orange-400">1 Nov – 30 Nov</span>
              </div>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button className="bg-orange-400 font-bold text-black flex items-center gap-2 hover:bg-orange-300 w-full sm:w-auto">
                  <Plus className="w-4 h-4" /> Create New Offer
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl bg-[#131C2E] border border-white/10 text-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="space-y-1">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/10">
                      <Tag className="h-5 w-5 text-orange-400" />
                    </div>
                    <div>
                      <DialogTitle className="text-xl font-bold">Create New Offer</DialogTitle>
                      <p className="text-xs text-slate-400">Fill in the details to publish a new coupon for players</p>
                    </div>
                  </div>
                </DialogHeader>
                <div className="space-y-6 py-2">
                  <div className="space-y-4 rounded-xl border border-white/5 bg-[#182238] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Basic Info</p>
                    <div>
                      <p className="text-xs font-semibold text-slate-400 mb-2">Offer Code (auto-generated)</p>
                      <div className="inline-flex items-center gap-2 rounded-lg bg-[#0B1020]/50 border border-white/10 px-3 py-2">
                        <span className="font-mono text-sm font-bold text-orange-300">{offerCode}</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-slate-300">Title</Label>
                        <Input value={newOffer.title} onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })} placeholder="Offer title" className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Description</Label>
                      <Textarea value={newOffer.description} onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })} placeholder="Describe your offer" className="bg-[#182238] border-white/10 text-white focus:border-orange-400 min-h-[80px]" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Terms & Conditions</Label>
                      <Textarea value={newOffer.terms} onChange={(e) => setNewOffer({ ...newOffer, terms: e.target.value })} placeholder="Add terms and conditions" className="bg-[#182238] border-white/10 text-white focus:border-orange-400 min-h-[80px]" />
                    </div>
                  </div>

                  <div className="space-y-4 rounded-xl border border-white/5 bg-[#182238] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Discount</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-slate-300">Type</Label>
                        <select value={newOffer.discountType} onChange={(e) => setNewOffer({ ...newOffer, discountType: e.target.value })} className="w-full bg-[#182238] border border-white/10 rounded-md px-3 py-2 text-white focus:border-orange-400">
                          <option value="PERCENTAGE">Percentage</option>
                          <option value="FIXED">Fixed Amount</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-300">Value</Label>
                        <Input type="number" value={newOffer.discountValue} onChange={(e) => setNewOffer({ ...newOffer, discountValue: parseNumeric(e.target.value) })} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-300">Max Discount (₹)</Label>
                        <Input type="number" value={newOffer.maxDiscount} onChange={(e) => setNewOffer({ ...newOffer, maxDiscount: parseNumeric(e.target.value) })} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4 rounded-xl border border-white/5 bg-[#182238] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Availability</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-slate-300">Number of Coupons</Label>
                        <Input type="number" value={newOffer.couponCount} onChange={(e) => setNewOffer({ ...newOffer, couponCount: parseNumeric(e.target.value) })} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-300">Valid for (days) after redemption</Label>
                        <Input type="number" value={newOffer.validityDays} onChange={(e) => setNewOffer({ ...newOffer, validityDays: parseNumeric(e.target.value) })} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-slate-300">Min Booking Amount (₹)</Label>
                      <Input type="number" value={newOffer.minBookingAmount} onChange={(e) => setNewOffer({ ...newOffer, minBookingAmount: parseNumeric(e.target.value) })} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                    </div>
                  </div>

                  <div className="space-y-4 rounded-xl border border-white/5 bg-[#182238] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Offer Image</p>
                    <div className="flex flex-col sm:flex-row gap-4 items-start">
                      <div className="flex-1">
                        <Input type="file" accept="image/*" onChange={handleImageUpload} className="bg-[#182238] border-white/10 text-white focus:border-orange-400" />
                      </div>
                      {newOffer.imageUrl && (
                        <img src={newOffer.imageUrl} alt="preview" className="h-24 w-32 object-cover rounded-lg border border-white/10" />
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-orange-400/20 bg-gradient-to-br from-orange-400/5 to-emerald-500/5 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">Live Preview</p>
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="font-mono text-lg font-bold text-orange-300">{offerCode}</p>
                        <p className="text-sm font-semibold text-white truncate">{newOffer.title || "Offer title"}</p>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{newOffer.description || "Description"}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-3xl font-black text-orange-400">
                          {newOffer.discountType === "PERCENTAGE" ? `${newOffer.discountValue}%` : `₹${newOffer.discountValue}`}
                        </p>
                        <p className="text-[10px] text-slate-500">OFF</p>
                      </div>
                    </div>
                    {newOffer.imageUrl && (
                      <img src={newOffer.imageUrl} alt="preview" className="mt-3 h-28 w-full object-cover rounded-lg border border-white/10" />
                    )}
                    <p className="mt-3 text-[10px] text-slate-500">Valid for {newOffer.validityDays} days after redemption · {newOffer.couponCount} coupons</p>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" className="border-white/10 text-white hover:bg-white/5" onClick={() => setCreateOpen(false)}>Cancel</Button>
                    <Button
                      className="bg-orange-400 font-bold text-black hover:bg-orange-300 px-6"
                      disabled={createOffer.isPending || !newOffer.title || (newOffer.description || "").trim().split(/\s+/).filter(Boolean).length > 30}
                        onClick={() =>
                          createOffer.mutate({
                            sponsorId: sponsor?.id,
                            code: offerCode,
                            title: newOffer.title,
                            description: newOffer.description,
                            discountType: newOffer.discountType as any,
                            discountValue: newOffer.discountValue,
                            minBookingAmount: newOffer.minBookingAmount,
                            maxDiscount: newOffer.maxDiscount,
                            validityDays: newOffer.validityDays,
                            maxUses: newOffer.couponCount,
                            imageUrl: newOffer.imageUrl || undefined,
                          })
                        }
                    >
                      {createOffer.isPending ? "Creating..." : "Create Offer"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            </div>
            </div>
          </section>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <StatCard
              icon={<BarChart3 className="text-orange-400" />}
              title="Total Offers Created"
              value={totalOffers}
              change={`${totalOffers} total`}
              changeType="positive"
            />
            <StatCard
              icon={<Activity className="text-purple-400" />}
              title="Total Offer Distributions"
              value={totalDistributed}
              change="+0%"
              changeType="positive"
            />
            <StatCard
              icon={<Users className="text-blue-400" />}
              title="Customers Gained"
              value={customersGained}
              change="+0%"
              changeType="positive"
            />
            <StatCard
              icon={<Tag className="text-yellow-400" />}
              title="Offer Redemptions"
              value={totalRedemptions}
              change="+0%"
              changeType="positive"
            />
          </div>

          {/* Coupon Analytics */}
          <Card className="bg-[#131C2E] border-white/10 mb-6">
            <CardContent className="p-4">
              <h3 className="text-sm font-bold mb-3">Coupon Analytics (12 months)</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                <div>
                  <p className="text-[10px] text-slate-400">Distributed</p>
                  <p className="text-lg font-bold text-white">{couponAnalytics?.totals?.distributed ?? 0}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Redeemed</p>
                  <p className="text-lg font-bold text-green-400">{couponAnalytics?.totals?.redeemed ?? 0}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Expired</p>
                  <p className="text-lg font-bold text-red-400">{couponAnalytics?.totals?.expired ?? 0}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Redemption Rate</p>
                  <p className="text-lg font-bold text-orange-400">{Math.round((couponAnalytics?.totals?.redemptionRate ?? 0) * 100)}%</p>
                </div>
              </div>
              <div className="space-y-1">
                {(couponAnalytics?.topCoupons || []).slice(0, 5).map((c: any) => (
                  <div key={c.offerId} className="flex items-center justify-between text-xs border border-white/5 rounded px-2 py-1">
                    <span className="text-white font-mono">{c.code}</span>
                    <span className="text-slate-400">{c.redeemed}/{c.distributed} redeemed</span>
                  </div>
                ))}
                {(couponAnalytics?.topCoupons?.length || 0) === 0 && <p className="text-slate-500 text-xs">No coupon data yet.</p>}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left column: charts */}
            <div className="gap-6">
              {/* Offer Distribution Overview */}
              <Card className="bg-[#131C2E] border-white/10">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <Gift className="w-5 h-5 text-orange-400" />
                      <h2 className="text-lg font-bold">Offer Distribution Overview</h2>
                    </div>
                    <p className="text-xs text-slate-400">How your offers were distributed to players</p>
                  </div>
                  <div className="flex flex-col lg:flex-row gap-8 lg:items-center">
                    <div className="w-full lg:w-1/2">
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height={300}>
                          <PieChart>
                            <Pie
                              data={distributionData}
                              cx="50%"
                              cy="50%"
                              innerRadius={80}
                              outerRadius={110}
                              fill="#8884d8"
                              labelLine={false}
                            >
                              {distributionData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={STATIC_COLORS[index % STATIC_COLORS.length]} />
                              ))}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-6 lg:mt-0 lg:w-1/2 space-y-3">
                        {distributionData.map((entry, index) => (
                          <div key={entry.name} className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: STATIC_COLORS[index % STATIC_COLORS.length] }} />
                              <span className="text-sm text-white">{entry.name}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-sm font-bold text-white">{entry.value}</span>
                              <span className="text-[10px] text-slate-400">
                                {totalDistributed ? Math.round((entry.value / totalDistributed) * 100) + "%" : "0%"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Customers & Business Impact */}
              <Card className="bg-[#131C2E] border-white/10 mt-6 lg:mt-0">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-orange-400" />
                      <h2 className="text-lg font-bold">Customers & Business Impact</h2>
                    </div>
                    <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/10 bg-[#182238] px-3 py-1.5 text-xs text-slate-300">
                      <span>Customers</span>
                    </div>
                  </div>
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height={260}>
                      <LineChart data={trendData}>
                        <defs>
                          <linearGradient id="colorCustomers" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#8884d8" stopOpacity={0.8} />
                            <stop offset="100" stopColor="#8884d8" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorRedemptions" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0" stopColor="#22c55e" stopOpacity={0.8} />
                            <stop offset="100" stopColor="#22c55e" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <Line type="monotone" dataKey="customers" stroke="#8884d8" strokeWidth={2} dot={false} fillOpacity={1} fill="url(#colorCustomers)" />
                        <Line type="monotone" dataKey="redemptions" stroke="#22c55e" strokeWidth={2} dot={false} fillOpacity={1} fill="url(#colorRedemptions)" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-4 flex justify-between items-end">
                    <div className="flex items-center gap-1">
                      <span className="w-3 h-3 rounded-full bg-[#8884d8]" />
                      <span className="text-[10px] text-slate-400">Customers Gained</span>
                    </div>
                    <div className="flex items-center gap-1 ml-6">
                      <span className="w-3 h-3 rounded-full bg-[#22c55e]" />
                      <span className="text-[10px] text-slate-400">Offer Redemptions</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Distributed Coupons */}
              <Card className="bg-[#131C2E] border-white/10 mt-6">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <Gift className="w-5 h-5 text-orange-400" />
                      <h3 className="text-sm font-bold">Distributed Coupons</h3>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-slate-300">
                      <thead>
                        <tr className="text-[10px] text-slate-500 border-b border-white/5">
                          <th className="text-left pb-2">Name</th>
                          <th className="text-left pb-2">Number</th>
                          <th className="text-center pb-2">Coupons</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                    {(distributedCoupons || []).map((r: any) => (
                      <tr key={r.user?.id} className="hover:bg-white/5">
                        <td className="text-sm text-white">{r.user?.name}</td>
                        <td className="text-sm text-white">{r.user?.phone}</td>
                        <td className="text-center text-sm font-bold text-orange-400">{r.count}</td>
                      </tr>
                    ))}
                    {(distributedCoupons?.length || 0) === 0 && (
                      <tr>
                        <td colSpan={3} className="text-center text-slate-400 text-sm py-8">No distributed coupons yet.</td>
                      </tr>
                    )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Right column: tables */}
            <div className="gap-6">
              {/* My Offers */}
              <Card className="bg-[#131C2E] border-white/10">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <Tag className="w-5 h-5 text-orange-400" />
                      <h3 className="text-sm font-bold">My Offers</h3>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                      <Input
                        placeholder="Search offers..."
                        value={offerSearch}
                        onChange={(e) => setOfferSearch(e.target.value)}
                        className="bg-[#182238] border-white/10 text-white text-xs h-9"
                      />
                      <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        className="bg-[#182238] border border-white/10 rounded-md px-2 py-1.5 text-xs text-white h-9"
                      >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(offers || [])
                      .filter((o: any) => {
                        const matchesSearch = !offerSearch || o.title?.toLowerCase().includes(offerSearch.toLowerCase()) || o.code?.toLowerCase().includes(offerSearch.toLowerCase())
                        const matchesStatus = statusFilter === "all" || (statusFilter === "active" ? o.isActive : !o.isActive)
                        return matchesSearch && matchesStatus
                      })
                      .slice(0, 6)
                      .map((offer: any) => (
                        <div key={offer.id} className="rounded-xl border border-white/10 bg-[#131C2E] p-4 hover:border-orange-400/30 transition-colors">
                          {offer.imageUrl && (
                            <img src={offer.imageUrl} alt={offer.title} className="mb-3 h-24 w-full object-cover rounded-lg border border-white/10" />
                          )}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-mono text-xs font-bold text-orange-300">{offer.code}</span>
                                <Badge className={offer.isActive ? "bg-green-500/15 text-green-300" : "bg-slate-500/15 text-slate-300"}>
                                  {offer.isActive ? "Active" : "Inactive"}
                                </Badge>
                              </div>
                              <h4 className="font-semibold text-white text-sm">{offer.title}</h4>
                              <p className="text-xs text-slate-400 mt-1 line-clamp-2">{offer.description}</p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-lg font-bold text-orange-400">
                                {offer.discountType === "PERCENTAGE" ? `${offer.discountValue}%` : `₹${offer.discountValue}`}
                              </p>
                              <p className="text-[10px] text-slate-500">OFF</p>
                            </div>
                          </div>
                          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                            <div className="rounded-lg bg-white/5 p-2">
                              <p className="text-xs font-bold text-white">{Number(offer.maxUses || 0)}</p>
                              <p className="text-[9px] text-slate-500">Total</p>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <p className="text-xs font-bold text-white">{Number(offer.distributedCount || 0)}</p>
                              <p className="text-[9px] text-slate-500">Distributed</p>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <p className="text-xs font-bold text-white">{Number(offer.redeemedCount || 0)}</p>
                              <p className="text-[9px] text-slate-500">Redeemed</p>
                            </div>
                            <div className="rounded-lg bg-white/5 p-2">
                              <p className="text-xs font-bold text-white">{Math.max(0, Number(offer.maxUses || 0) - Number(offer.redeemedCount || 0))}</p>
                              <p className="text-[9px] text-slate-500">Remaining</p>
                            </div>
                          </div>
                          <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500">
                            <span>Valid until {new Date(offer.validTo).toLocaleDateString()}</span>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[10px] border-white/10 text-white hover:bg-white/5"
                              disabled={toggleOffer.isPending}
                              onClick={() => toggleOffer.mutate({ offerId: offer.id, isActive: !offer.isActive })}
                            >
                              {offer.isActive ? "Pause" : "Activate"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-7 text-[10px] border-red-500/30 text-red-400 hover:bg-red-500/10"
                              disabled={deleteOffer.isPending}
                              onClick={() => { if (confirm("Delete this offer?")) deleteOffer.mutate({ offerId: offer.id }) }}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      ))}
                    {(offers?.length || 0) === 0 && (
                      <div className="col-span-full text-center py-8 text-slate-400 text-sm">No offers yet. Create your first offer.</div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Recent Redemptions */}
              <Card className="bg-[#131C2E] border-white/10 mt-6 lg:mt-0">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-orange-400" />
                      <h3 className="text-sm font-bold">Recent Redemptions</h3>
                    </div>
                    <Link href="/dashboard/sponsor/redemptions" className="text-[10px] text-orange-400 font-semibold hover:underline">View All →</Link>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-slate-300">
                      <thead>
                        <tr className="text-[10px] text-slate-500 border-b border-white/5">
                          <th className="text-left pb-2">Player</th>
                          <th className="text-left pb-2">Offer</th>
                          <th className="text-right pb-2">Saved</th>
                          <th className="text-right pb-2">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                    {(recentRedemptions || []).map((r: any) => (
                      <tr key={r.id} className="hover:bg-white/5">
                        <td className="text-sm text-white">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-full bg-white/10 flex items-center justify-center text-[10px]">
                              {r.user?.name?.charAt(0) || "U"}
                            </span>
                            <span className="text-white">{r.user?.name}</span>
                          </div>
                        </td>
                        <td className="text-sm text-white">{r.offer?.title}</td>
                        <td className="text-right text-sm font-medium text-white">{r.discountApplied != null ? `₹${r.discountApplied}` : "-"}</td>
                        <td className="text-right text-xs text-slate-400">{r.redeemedAt ? new Date(r.redeemedAt).toLocaleDateString() : "-"}</td>
                      </tr>
                    ))}
                    {(recentRedemptions?.length || 0) === 0 && (
                      <tr>
                        <td colSpan={4} className="text-center text-slate-400 text-sm py-8">No redemptions yet.</td>
                      </tr>
                    )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, title, value, change, changeType }: { icon: React.ReactNode; title: string; value: number | string; change: string; changeType: "positive" | "negative" }) {
  return (
    <Card className="bg-[#131C2E] border-white/10">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] text-slate-400 mb-1">{title}</p>
            <p className="text-2xl font-bold text-white">{value}</p>
          </div>
          {Icon}
        </div>
        <div className="mt-2 flex items-center gap-1">
          <span className={`text-[10px] font-bold ${changeType === "positive" ? "text-green-400" : "text-red-400"}`}>{change}</span>
        </div>
      </CardContent>
    </Card>
  )
}
