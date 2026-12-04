"use client"

import { useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  Gift,
  Plus,
  Tag,
  CalendarDays,
  Menu,
  LogOut,
  User,
  Building2,
} from "lucide-react"
import { Sidebar } from "@/components/layout/Sidebar"
import { TopNavbar } from "@/modules/shared/components/layout/TopNavbar"
import { trpc } from "@/lib/trpc"
import { toast } from "@/hooks/use-toast"
import { parseNumeric } from "@/lib/utils"

export default function SponsorOffersPage() {
  const { data: session, status } = useSession()
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [editingOffer, setEditingOffer] = useState<{
    id: string
    maxUses: number
    redeemedCount: number
    imageUrl: string
    code: string
  } | null>(null)
  const [editMaxUses, setEditMaxUses] = useState("")
  const [editImageUrl, setEditImageUrl] = useState("")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [offerSearch, setOfferSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all")
  const [newOffer, setNewOffer] = useState({
    code: generateOfferCode(),
    title: "",
    description: "",
    terms: "",
    discountType: "PERCENTAGE",
    discountValue: 10,
    minBookingAmount: 0,
    maxDiscount: 0,
    validFrom: new Date().toISOString().split("T")[0],
    validTo: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    couponCount: 100,
    validityDays: 30,
    imageUrl: "",
  })

  function generateOfferCode(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    let code = "SK"
    for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length))
    return code
  }

  const { data: sponsor } = trpc.sponsors.getByUser.useQuery()
  const { data: offers, isLoading, refetch } = trpc.offers.myOffers.useQuery()

  const createOffer = trpc.offers.create.useMutation({
    onSuccess: () => {
      toast({ title: "Offer Created", description: "Your offer is pending admin approval" })
      setCreateOpen(false)
      refetch()
    },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const editOffer = trpc.offers.update.useMutation({
    onSuccess: () => {
      toast({ title: "Offer Updated", description: "Coupon count and image updated" })
      setEditOpen(false)
      setEditingOffer(null)
      refetch()
    },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const toggleOffer = trpc.offers.update.useMutation({
    onSuccess: () => refetch(),
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const generateAvail = trpc.offers.generateAvailOffer.useMutation({
    onSuccess: () => { toast({ title: "Avail offer created" }); refetch() },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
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
          <Link href="/auth/login?callbackUrl=/dashboard/sponsor/offers" className="mt-6 w-full block">
            <Button className="w-full bg-orange-400 font-bold text-black hover:bg-orange-300">Sign In</Button>
          </Link>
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
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/10">
                <Tag className="h-5 w-5 text-orange-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">My Offers</h1>
              </div>
            </div>
              <Dialog open={createOpen} onOpenChange={setCreateOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-orange-400 font-bold text-black flex items-center gap-2 hover:bg-orange-300 w-full sm:w-auto">
                    <Plus className="w-4 h-4" /> Create New Offer
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl bg-[#131C2E] border border-white/10 text-white rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader className="space-y-1 p-6 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/10">
                        <Tag className="h-5 w-5 text-orange-400" />
                      </div>
                      <div>
                        <DialogTitle className="text-xl font-bold text-white">Create New Offer</DialogTitle>
                        <p className="text-xs text-slate-400">Fill in the details to publish a new coupon for players</p>
                      </div>
                    </div>
                  </DialogHeader>
                  <div className="space-y-5 p-6">
                    {/* Auto-generated code badge */}
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-400/10">
                        <Tag className="h-4 w-4 text-orange-400" />
                      </div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Offer Code</p>
                        <span className="font-mono text-sm font-bold text-orange-300 bg-orange-400/10 px-2.5 py-1 rounded border border-orange-400/20">{newOffer.code}</span>
                      </div>
                    </div>

                    {/* Basic info */}
                    <section className="space-y-4 rounded-xl border border-white/5 bg-[#182238]/50 p-5 backdrop-blur-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-400"></div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Offer Details</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Title</Label>
                          <Input value={newOffer.title} onChange={(e) => setNewOffer({ ...newOffer, title: e.target.value })} placeholder="Enter offer title" className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Discount Type</Label>
                          <select value={newOffer.discountType} onChange={(e) => setNewOffer({ ...newOffer, discountType: e.target.value })} className="w-full bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20 appearance-none">
                            <option value="PERCENTAGE">Percentage</option>
                            <option value="FIXED">Fixed Amount</option>
                          </select>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-slate-300">Description</Label>
                        <Textarea value={newOffer.description} onChange={(e) => setNewOffer({ ...newOffer, description: e.target.value })} placeholder="Briefly describe your offer" className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20 min-h-[80px]" />
                        <p className="text-[10px] text-slate-500">{`${(newOffer.description || "").trim().split(/\s+/).filter(Boolean).length}/30 words`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs font-medium text-slate-300">Terms & Conditions</Label>
                        <Textarea value={newOffer.terms} onChange={(e) => setNewOffer({ ...newOffer, terms: e.target.value })} placeholder="Add terms and conditions (optional)" className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20 min-h-[80px]" />
                      </div>
                    </section>

                    {/* Discount */}
                    <section className="space-y-4 rounded-xl border border-white/5 bg-[#182238]/50 p-5 backdrop-blur-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-400"></div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Discount</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Discount Value</Label>
                          <div className="relative">
                            <Input type="number" value={newOffer.discountValue} onChange={(e) => setNewOffer({ ...newOffer, discountValue: parseNumeric(e.target.value) })} className="bg-[#0B1020]/50 border-white/10 rounded-lg pl-9 pr-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                            {newOffer.discountType === "PERCENTAGE" ? <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">%</span> : <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">₹</span>}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Max Discount (₹)</Label>
                          <Input type="number" value={newOffer.maxDiscount} onChange={(e) => setNewOffer({ ...newOffer, maxDiscount: parseNumeric(e.target.value) })} placeholder="0" className="bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                          <p className="text-[10px] text-slate-500">Set 0 for no cap</p>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Min Booking (₹)</Label>
                          <Input type="number" value={newOffer.minBookingAmount} onChange={(e) => setNewOffer({ ...newOffer, minBookingAmount: parseNumeric(e.target.value) })} placeholder="0" className="bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                          <p className="text-[10px] text-slate-500">Set 0 for no minimum</p>
                        </div>
                      </div>
                    </section>

                    {/* Availability */}
                    <section className="space-y-4 rounded-xl border border-white/5 bg-[#182238]/50 p-5 backdrop-blur-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-400"></div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Availability</p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Number of Coupons</Label>
                          <Input type="number" value={newOffer.couponCount} onChange={(e) => setNewOffer({ ...newOffer, couponCount: parseNumeric(e.target.value) })} placeholder="100" className="bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-slate-300">Valid For (days)</Label>
                          <Input type="number" value={newOffer.validityDays} onChange={(e) => setNewOffer({ ...newOffer, validityDays: parseNumeric(e.target.value) })} placeholder="30" className="bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20" />
                        </div>
                      </div>
                    </section>

                    {/* Image */}
                    <section className="space-y-4 rounded-xl border border-white/5 bg-[#182238]/50 p-5 backdrop-blur-sm">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="h-2.5 w-2.5 rounded-full bg-orange-400"></div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Offer Image</p>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-3 items-center">
                        <div className="w-full">
                          <Input type="file" accept="image/*" onChange={handleImageUpload} className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20 cursor-pointer" />
                        </div>
                        {newOffer.imageUrl && (
                          <img src={newOffer.imageUrl} alt="preview" className="h-20 w-24 object-cover rounded-lg border border-white/10" />
                        )}
                      </div>
                    </section>

                    {/* Live Preview */}
                    <section className="rounded-2xl border border-orange-400/20 bg-gradient-to-br from-[#1a2a1e] via-[#131C2E] to-[#1a1e2a] p-6 shadow-lg shadow-orange-400/10">
                      <div className="flex items-center justify-between mb-4">
                        <p className="text-[10px] font-semibold uppercase tracking-widest text-orange-400">Live Preview</p>
                        <span className="rounded-full bg-orange-400/10 px-2 py-0.5 text-[10px] font-bold text-orange-400">{newOffer.code}</span>
                      </div>
                      {newOffer.imageUrl && (
                        <img src={newOffer.imageUrl} alt="preview" className="mb-4 h-32 w-full object-cover rounded-xl border border-white/10" />
                      )}
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-lg font-bold text-white">{newOffer.title || "Offer title"}</h3>
                          <p className="mt-1.5 text-xs text-slate-400 line-clamp-3">{newOffer.description || "Description"}</p>
                          {newOffer.terms && <p className="mt-2.5 text-[10px] text-slate-500 line-clamp-2">Terms: {newOffer.terms}</p>}
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-5xl font-black text-orange-400 leading-none">
                            {newOffer.discountType === "PERCENTAGE" ? `${newOffer.discountValue}%` : `₹${newOffer.discountValue}`}
                          </p>
                          <p className="text-[10px] font-bold text-slate-400 mt-1">OFF</p>
                        </div>
                      </div>
                      <div className="mt-5 grid grid-cols-3 gap-3 text-[10px]">
                        <div className="rounded-lg bg-white/5 p-2.5">
                          <p className="text-slate-500 uppercase tracking-wider">Min booking</p>
                          <p className="font-bold text-white">₹{newOffer.minBookingAmount}</p>
                        </div>
                        <div className="rounded-lg bg-white/5 p-2.5">
                          <p className="text-slate-500 uppercase tracking-wider">Max discount</p>
                          <p className="font-bold text-white">₹{newOffer.maxDiscount}</p>
                        </div>
                        <div className="rounded-lg bg-white/5 p-2.5">
                          <p className="text-slate-500 uppercase tracking-wider">Validity</p>
                          <p className="font-bold text-white">{newOffer.validityDays} days</p>
                        </div>
                      </div>
                    </section>

                    <div className="flex justify-end gap-2 pt-4 border-t border-white/10">
                      <Button variant="outline" className="border-white/10 text-white hover:bg-white/5 px-4" onClick={() => setCreateOpen(false)}>Cancel</Button>
                      <Button
                        className="bg-orange-400 font-bold text-black hover:bg-orange-300 px-6"
                        disabled={createOffer.isPending || !newOffer.title || (newOffer.description || "").trim().split(/\s+/).filter(Boolean).length > 30}
                        onClick={() =>
                          createOffer.mutate({
                            sponsorId: sponsor?.id,
                            code: newOffer.code,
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

              {/* Edit Offer Dialog */}
              <Dialog open={editOpen} onOpenChange={setEditOpen}>
                <DialogContent className="max-w-md bg-[#131C2E] border border-white/10 text-white rounded-2xl shadow-2xl">
                  <DialogHeader className="space-y-1 p-6 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-400/10">
                        <Tag className="h-5 w-5 text-orange-400" />
                      </div>
                      <div>
                        <DialogTitle className="text-xl font-bold text-white">Edit Offer</DialogTitle>
                        <p className="text-xs text-slate-400">
                          Coupon code: <span className="font-mono text-orange-300">{editingOffer?.code}</span>
                        </p>
                      </div>
                    </div>
                  </DialogHeader>
                  <div className="p-6 space-y-4">
                    {/* Coupons */}
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-slate-300">Number of Coupons</Label>
                      <div className="relative">
                        <Input
                          type="number"
                          value={editMaxUses}
                          onChange={(e) => setEditMaxUses(e.target.value)}
                          className="bg-[#0B1020]/50 border-white/10 rounded-lg px-3 py-2.5 text-white focus:border-orange-400 focus:ring-orange-400/20"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">
                          Min: {editingOffer?.redeemedCount || 0}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500">
                        Cannot be less than redeemed coupons ({editingOffer?.redeemedCount || 0}).
                      </p>
                    </div>

                    {/* Image */}
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-slate-300">Offer Image</Label>
                      <div className="flex flex-col sm:flex-row gap-3 items-center">
                        <Input
                          type="file"
                          accept="image/*"
                          onChange={async (e: React.ChangeEvent<HTMLInputElement>) => {
                            const file = e.target.files?.[0]
                            if (!file) return
                            const formData = new FormData()
                            formData.append("file", file)
                            try {
                              const res = await fetch("/api/upload/offer-image", { method: "POST", body: formData })
                              const data = await res.json()
                              if (!res.ok) throw new Error(data.error || "Upload failed")
                              setEditImageUrl(data.url)
                              toast({ title: "Uploaded", description: "Image uploaded" })
                            } catch (err: any) {
                              toast({ title: "Error", description: err.message, variant: "destructive" })
                            }
                          }}
                          className="bg-[#0B1020]/50 border-white/10 text-white focus:border-orange-400 focus:ring-orange-400/20 cursor-pointer"
                        />
                        {editImageUrl && (
                          <img src={editImageUrl} alt="preview" className="h-20 w-24 object-cover rounded-lg border border-white/10" />
                        )}
                      </div>
                    </div>

                    <p className="text-[10px] text-slate-500">
                      Only coupon count and image can be edited. Code, title, discount and dates are fixed.
                    </p>
                  </div>
                  <div className="flex justify-end gap-2 p-4 border-t border-white/10">
                    <Button variant="outline" className="border-white/10 text-white hover:bg-white/5 px-4" onClick={() => setEditOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-orange-400 font-bold text-black hover:bg-orange-300 px-6"
                      disabled={editOffer.isPending || !editMaxUses}
                      onClick={() => {
                        if (!editingOffer) return
                        const newMaxUses = Number(editMaxUses)
                        if (newMaxUses < editingOffer.redeemedCount) {
                          toast({ title: "Invalid", description: "Coupon count cannot be less than redeemed coupons", variant: "destructive" })
                          return
                        }
                        editOffer.mutate({
                          offerId: editingOffer.id,
                          maxUses: newMaxUses,
                          imageUrl: editImageUrl || undefined,
                        })
                      }}
                    >
                      {editOffer.isPending ? "Saving..." : "Save Changes"}
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
          </div>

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
                  .map((offer: any) => (
                    <div key={offer.id} className="rounded-xl border border-white/10 bg-[#131C2E] p-4 hover:border-orange-400/30 transition-colors">
                      {offer.imageUrl && (
                        <img src={offer.imageUrl} alt={offer.title} className="mb-3 h-32 w-full object-cover rounded-lg border border-white/10" />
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
                          className="h-7 text-[10px] border-white/10 text-white hover:bg-white/5"
                          disabled={generateAvail.isPending}
                          onClick={() => generateAvail.mutate({ offerId: offer.id, validityDays: 7 })}
                        >
                          {generateAvail.isPending ? "..." : "Generate Avail"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-[10px] border-white/10 text-white hover:bg-white/5"
                          onClick={() => {
                            setEditingOffer({
                              id: offer.id,
                              maxUses: Number(offer.maxUses || 0),
                              redeemedCount: Number(offer.redeemedCount || 0),
                              imageUrl: offer.imageUrl || "",
                              code: offer.code,
                            })
                            setEditMaxUses(String(offer.maxUses || 0))
                            setEditImageUrl(offer.imageUrl || "")
                            setEditOpen(true)
                          }}
                        >
                          Edit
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
        </div>
      </div>
    </div>
  )
}