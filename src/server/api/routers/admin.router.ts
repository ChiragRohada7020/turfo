import { z } from "zod"
import { createTRPCRouter, adminProcedure } from "@/server/trpc/init"
import prisma from "@/lib/prisma"
import { Role, BookingStatus, PaymentStatus, PayoutStatus, Prisma } from "@prisma/client"

export const adminRouter = createTRPCRouter({
    users: adminProcedure
      .input(z.object({ page: z.number().default(1), limit: z.number().default(20), role: z.nativeEnum(Role).optional(), search: z.string().optional() }))
      .query(async ({ input }) => {
        const where: Prisma.UserWhereInput = {}
        if (input.role) where.role = input.role
        if (input.search) {
          where.OR = [
            { name: { contains: input.search, mode: "insensitive" } },
            { email: { contains: input.search, mode: "insensitive" } },
            { phone: { contains: input.search, mode: "insensitive" } },
          ]
        }

        const [users, total] = await Promise.all([
          prisma.user.findMany({
            where,
            select: { id: true, email: true, name: true, phone: true, role: true, isPhoneVerified: true, isVerified: true, createdAt: true },
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            orderBy: { createdAt: "desc" },
          }),
          prisma.user.count({ where }),
        ])

        return { users, total, page: input.page, totalPages: Math.ceil(total / input.limit) }
      }),

    getUser: adminProcedure
      .input(z.object({ userId: z.string() }))
      .query(async ({ input }) => {
        const user = await prisma.user.findUnique({
          where: { id: input.userId },
          select: {
            id: true, name: true, email: true, phone: true, role: true, isPhoneVerified: true, isVerified: true, createdAt: true, city: true, state: true, avatarUrl: true, cibilScore: true, lastSeenAt: true, lastActiveAt: true,
            bookings: {
              select: { id: true, status: true, startTime: true, endTime: true, totalPrice: true, duration: true, facility: { select: { name: true, city: true, sportTypes: true } } },
              orderBy: { startTime: "desc" },
              take: 50,
            },
            reviews: { select: { id: true, rating: true, comment: true, createdAt: true, facility: { select: { name: true } } } },
            _count: { select: { bookings: true, reviews: true } },
          },
        })
        if (!user) throw new Error("User not found")
        const completedBookings = user.bookings.filter((b: any) => b.status === "COMPLETED")
        const totalMinutes = user.bookings.reduce((sum: number, b: any) => sum + (b.duration || 0), 0)
        const sports = Array.from(new Set(user.bookings.map((b: any) => b.facility?.name).filter(Boolean)))

        // online status
        const now = Date.now()
        const lastSeen = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0
        const diffMin = lastSeen ? (now - lastSeen) / 60000 : Infinity
        const onlineStatus = diffMin <= 5 ? "online" : diffMin <= 30 ? "away" : "offline"

        // histograms
        const hourHist = new Array(24).fill(0)
        const dayHist = new Array(7).fill(0)
        for (const b of user.bookings) {
          const d = new Date(b.startTime)
          hourHist[d.getHours()] += 1
          dayHist[d.getDay()] += 1
        }
        const bestBookingHour = hourHist.indexOf(Math.max(...hourHist))
        const bestBookingDay = dayHist.indexOf(Math.max(...dayHist))

        // preferred sports from facility sportTypes of booked facilities
        const sportCounts: Record<string, number> = {}
        for (const b of user.bookings) {
          const types = (b.facility?.sportTypes || []) as string[]
          for (const t of types) sportCounts[t] = (sportCounts[t] || 0) + 1
        }
        const preferredSports = Object.entries(sportCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([s]) => s)

        // page views last 30d
        const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        let totalPageViews30d = 0
        let topPaths: { path: string; count: number }[] = []
        let recentActivities: any[] = []
        try {
          const acts = await prisma.userActivity.findMany({
            where: { userId: input.userId },
            orderBy: { createdAt: "desc" },
            take: 200,
          })
          recentActivities = acts.slice(0, 20).map((a) => ({ id: a.id, type: a.type, metadata: a.metadata, createdAt: a.createdAt }))
          const recent30 = acts.filter((a) => new Date(a.createdAt) >= since)
          const pageViews = recent30.filter((a) => a.type === "PAGE_VIEW")
          totalPageViews30d = pageViews.length
          const pathCounts: Record<string, number> = {}
          for (const a of pageViews) {
            const meta: any = a.metadata || {}
            const p = meta.path || "/"
            pathCounts[p] = (pathCounts[p] || 0) + 1
          }
          topPaths = Object.entries(pathCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([path, count]) => ({ path, count }))
        } catch (e) {
          console.error("[admin.getUser] activity agg failed", e)
        }

        return {
          user,
          completedBookings: completedBookings.length,
          totalMinutes,
          sports,
          onlineStatus,
          lastSeenAt: user.lastSeenAt,
          lastActiveAt: user.lastActiveAt,
          bestBookingHour,
          bestBookingDay,
          bookingHourHistogram: hourHist,
          bookingDayHistogram: dayHist,
          preferredSports,
          totalPageViews30d,
          topPaths,
          recentActivities,
        }
      }),

    ownerAnalytics: adminProcedure
      .input(z.object({ userId: z.string(), months: z.number().min(1).max(24).default(12) }))
      .query(async ({ input }) => {
        const facilities = await prisma.facility.findMany({ where: { ownerId: input.userId }, select: { id: true, name: true, courts: { select: { id: true, name: true } } } })
        const facilityIds = facilities.map((f) => f.id)
        if (facilityIds.length === 0) return { totals: { bookings: 0, completed: 0, cancelled: 0, noShow: 0, revenue: 0, uniquePlayers: 0, repeatPlayers: 0, avgDuration: 0, walkIns: 0, avgRating: 0, reviewCount: 0, couponRedemptions: 0, couponDiscount: 0 }, byMonth: [], byHourOfDay: new Array(24).fill(0), byDayOfWeek: new Array(7).fill(0), topPlayers: [], courtUtilization: [] }
        const since = new Date()
        since.setMonth(since.getMonth() - (input.months - 1))
        since.setDate(1)
        since.setHours(0, 0, 0, 0)
        const bookings = await prisma.booking.findMany({
          where: { facilityId: { in: facilityIds }, startTime: { gte: since } },
          select: { id: true, userId: true, facilityId: true, courtId: true, startTime: true, endTime: true, duration: true, totalPrice: true, status: true, isWalkIn: true, user: { select: { id: true, name: true, email: true } } },
        })
        const reviews = await prisma.review.findMany({ where: { facilityId: { in: facilityIds } }, select: { rating: true } })
        const couponRedemptions = await prisma.offerRedemption.findMany({ where: { booking: { facilityId: { in: facilityIds } }, status: "REDEEMED" }, select: { discountApplied: true } })
        const totalBookings = bookings.length
        const completed = bookings.filter((b: any) => b.status === "COMPLETED").length
        const cancelled = bookings.filter((b: any) => b.status === "CANCELLED").length
        const noShow = bookings.filter((b: any) => b.status === "NO_SHOW").length
        const revenue = bookings.filter((b: any) => b.status === "COMPLETED" || b.status === "CONFIRMED").reduce((s: number, b: any) => s + Number(b.totalPrice || 0), 0)
        const uniquePlayers = new Set(bookings.map((b: any) => b.userId)).size
        const playerCounts = new Map<string, { name: string; bookings: number; spend: number }>()
        for (const b of bookings) {
          if (!playerCounts.has(b.userId)) playerCounts.set(b.userId, { name: b.user?.name || "Player", bookings: 0, spend: 0 })
          const p = playerCounts.get(b.userId)!
          p.bookings++
          if (b.status === "COMPLETED" || b.status === "CONFIRMED") p.spend += Number(b.totalPrice || 0)
        }
        const repeatPlayers = Array.from(playerCounts.values()).filter((p) => p.bookings > 1).length
        const avgDuration = totalBookings > 0 ? bookings.reduce((s: number, b: any) => s + (b.duration || 0), 0) / totalBookings : 0
        const walkIns = bookings.filter((b: any) => b.isWalkIn).length
        const avgRating = reviews.length > 0 ? reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length : 0
        const ist = (d: Date) => new Date(d.getTime() + 5.5 * 60 * 60 * 1000)
        const monthKey = (d: Date) => `${ist(d).getUTCFullYear()}-${String(ist(d).getUTCMonth() + 1).padStart(2, "0")}`
        const monthBuckets = new Map<string, { bookings: number; revenue: number }>()
        const now = new Date()
        for (let i = input.months - 1; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
          monthBuckets.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, { bookings: 0, revenue: 0 })
        }
        const byHourOfDay = new Array(24).fill(0)
        const byDayOfWeek = new Array(7).fill(0)
        for (const b of bookings) {
          const k = monthKey(b.startTime)
          if (monthBuckets.has(k)) { monthBuckets.get(k)!.bookings++; if (b.status === "COMPLETED" || b.status === "CONFIRMED") monthBuckets.get(k)!.revenue += Number(b.totalPrice || 0) }
          const d = ist(b.startTime)
          byHourOfDay[d.getUTCHours()]++
          byDayOfWeek[d.getUTCDay()]++
        }
        const byMonth = Array.from(monthBuckets.entries()).map(([month, v]) => ({ month, bookings: v.bookings, revenue: v.revenue }))
        const topPlayers = Array.from(playerCounts.entries()).map(([userId, v]) => ({ userId, name: v.name, bookings: v.bookings, spend: v.spend })).sort((a, b) => b.bookings - a.bookings).slice(0, 10)
        const courtMap = new Map<string, { courtId: string; name: string; bookings: number; hours: number }>()
        for (const f of facilities) for (const c of (f.courts || [])) courtMap.set(c.id, { courtId: c.id, name: c.name, bookings: 0, hours: 0 })
        for (const b of bookings) { if (b.courtId && courtMap.has(b.courtId)) { const c = courtMap.get(b.courtId)!; c.bookings++; c.hours += (b.duration || 0) / 60 } }
        const courtUtilization = Array.from(courtMap.values()).sort((a, b) => b.bookings - a.bookings)
        return { totals: { bookings: totalBookings, completed, cancelled, noShow, revenue, uniquePlayers, repeatPlayers, avgDuration, walkIns, avgRating, reviewCount: reviews.length, couponRedemptions: couponRedemptions.length, couponDiscount: couponRedemptions.reduce((s: number, r: any) => s + (r.discountApplied || 0), 0) }, byMonth, byHourOfDay, byDayOfWeek, topPlayers, courtUtilization }
      }),

    sponsorAnalytics: adminProcedure
      .input(z.object({ userId: z.string(), months: z.number().min(1).max(24).default(12) }))
      .query(async ({ input }) => {
        const sponsor = await prisma.sponsor.findUnique({ where: { userId: input.userId } })
        if (!sponsor) return null
        const offers = await prisma.offer.findMany({ where: { sponsorId: sponsor.id }, select: { id: true, code: true, title: true } })
        const offerIds = offers.map((o) => o.id)
        const offerMap = new Map(offers.map((o) => [o.id, o]))
        const redemptions = await prisma.offerRedemption.findMany({ where: { offerId: { in: offerIds } }, select: { id: true, offerId: true, status: true, redeemedAt: true, usedAt: true, discountApplied: true, userId: true } })
        const totalDistributed = redemptions.length
        const totalRedeemed = redemptions.filter((r) => r.status === "REDEEMED").length
        const totalExpired = redemptions.filter((r) => r.status === "EXPIRED").length
        const redemptionRate = totalDistributed > 0 ? totalRedeemed / totalDistributed : 0
        const ist = (d: Date) => new Date(d.getTime() + 5.5 * 60 * 60 * 1000)
        const monthKey = (d: Date) => `${ist(d).getUTCFullYear()}-${String(ist(d).getUTCMonth() + 1).padStart(2, "0")}`
        const monthBuckets = new Map<string, { distributed: number; redeemed: number }>()
        const now = new Date()
        for (let i = input.months - 1; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
          monthBuckets.set(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, { distributed: 0, redeemed: 0 })
        }
        for (const r of redemptions) {
          const k = monthKey(r.redeemedAt)
          if (monthBuckets.has(k)) monthBuckets.get(k)!.distributed++
          if (r.usedAt && r.status === "REDEEMED") {
            const rk = monthKey(r.usedAt)
            if (monthBuckets.has(rk)) monthBuckets.get(rk)!.redeemed++
          }
        }
        const byMonth = Array.from(monthBuckets.entries()).map(([month, v]) => ({ month, distributed: v.distributed, redeemed: v.redeemed }))
        const byHourOfDay = new Array(24).fill(0)
        const byDayOfWeek = new Array(7).fill(0)
        for (const r of redemptions) {
          if (r.status === "REDEEMED" && r.usedAt) {
            const d = ist(r.usedAt)
            byHourOfDay[d.getUTCHours()]++
            byDayOfWeek[d.getUTCDay()]++
          }
        }
        const grouped = new Map<string, { distributed: number; redeemed: number }>()
        for (const r of redemptions) {
          if (!grouped.has(r.offerId)) grouped.set(r.offerId, { distributed: 0, redeemed: 0 })
          const g = grouped.get(r.offerId)!
          g.distributed++
          if (r.status === "REDEEMED") g.redeemed++
        }
        const topCoupons = Array.from(grouped.entries()).map(([offerId, v]) => {
          const o = offerMap.get(offerId)
          return { offerId, code: o?.code, title: o?.title, distributed: v.distributed, redeemed: v.redeemed, rate: v.distributed > 0 ? v.redeemed / v.distributed : 0 }
        }).sort((a, b) => b.redeemed - a.redeemed).slice(0, 10)
        const recentEvents = await prisma.offerRedemption.findMany({ where: { offerId: { in: offerIds } }, include: { user: { select: { id: true, name: true, email: true } }, offer: { select: { id: true, code: true, title: true } } }, orderBy: { redeemedAt: "desc" }, take: 50 })
        return { sponsor: { id: sponsor.id, name: sponsor.name }, totals: { distributed: totalDistributed, redeemed: totalRedeemed, expired: totalExpired, redemptionRate }, byMonth, byHourOfDay, byDayOfWeek, topCoupons, recentEvents }
      }),

    distributeCoupons: adminProcedure
      .input(z.object({ userId: z.string(), offerId: z.string(), quantity: z.number().min(1).max(100) }))
      .mutation(async ({ input }) => {
        const user = await prisma.user.findUnique({ where: { id: input.userId } })
        if (!user) throw new Error("User not found")
        const offer = await prisma.offer.findUnique({ where: { id: input.offerId }, include: { sponsor: { select: { name: true } } } })
        if (!offer) throw new Error("Offer not found")
        if (!offer.isActive) throw new Error("Offer is not active")
        const now = new Date()
        if (now < offer.validFrom || now > offer.validTo) throw new Error("Offer is not valid at this time")

        const distributed = await prisma.offerRedemption.count({ where: { offerId: input.offerId } })
        const remaining = offer.maxUses - distributed
        if (input.quantity > remaining) throw new Error(`Only ${remaining} coupons remaining`)

        const userUsage = await prisma.offerRedemption.count({ where: { offerId: input.offerId, userId: input.userId } })
        if (userUsage + input.quantity > offer.maxUsesPerUser) throw new Error(`User can receive at most ${offer.maxUsesPerUser} of this offer (already has ${userUsage})`)

        const { randomBytes } = await import("crypto")
        const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
        const created: string[] = []
        for (let i = 0; i < input.quantity; i++) {
          const bytes = randomBytes(16)
          let code = ""
          for (let j = 0; j < 16; j++) code += alphabet[bytes[j] % alphabet.length]
          const redemption = await prisma.offerRedemption.create({
            data: {
              offerId: input.offerId,
              userId: input.userId,
              verificationCode: code,
              discountApplied: offer.discountValue,
              status: "ACTIVE",
            },
          })
          created.push(redemption.verificationCode)
        }
        // invalidate cached offer recommendations
        await prisma.offerRecommendation.deleteMany({ where: { userId: input.userId } }).catch(() => {})

        // Send WhatsApp with QR for each coupon (best-effort)
        if (user.phone) {
          try {
            const { connectWhatsApp, isWhatsAppAuthenticated } = await import("@/lib/whatsapp/service")
            await connectWhatsApp()
            for (let i = 0; i < 20 && !isWhatsAppAuthenticated(); i++) await new Promise((r) => setTimeout(r, 1000))
            const sock = await connectWhatsApp()
            const jid = `${user.phone.replace("+", "").replace(/\s/g, "")}@s.whatsapp.net`
            for (const code of created) {
              const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(code)}`
              const caption = `🎁 *New Coupon Assigned*\n\n*Offer:* ${offer.title}\n*Sponsor:* ${offer.sponsor?.name || "Sponsor"}\n*Code:* ${code}\n*Discount:* ${offer.discountValue}${offer.discountType === "PERCENTAGE" ? "%" : " flat"}\n*Valid till:* ${new Date(offer.validTo).toLocaleDateString("en-IN")}\n${offer.terms ? `*Terms:* ${offer.terms}\n` : ""}\nShow this QR to redeem.\n🌐 https://strikora.in`
              // Composite coupon image + QR into one image when possible
              let sendUrl = qrUrl
              try {
                if (offer.imageUrl) {
                  const fs = await import("fs")
                  const path = await import("path")
                  const sharp = (await import("sharp")).default
                  const localPath = offer.imageUrl.startsWith("http") ? null : path.join(process.cwd(), "public", offer.imageUrl.replace(/^\//, ""))
                  const qrRes = await fetch(qrUrl)
                  const qrBuf = Buffer.from(await qrRes.arrayBuffer())
                  if (localPath && fs.existsSync(localPath)) {
                    const baseMeta = await sharp(localPath).metadata()
                    const bw = baseMeta.width || 400
                    const outPath = path.join("/tmp", `coupon_${code}.png`)
                    await sharp({ create: { width: bw, height: (baseMeta.height || 300) + 260, channels: 3, background: { r: 255, g: 255, b: 255 } } })
                      .composite([
                        { input: localPath, top: 0, left: 0 },
                        { input: await sharp(qrBuf).resize(220, 220).toBuffer(), top: (baseMeta.height || 300) + 20, left: Math.floor((bw - 220) / 2) },
                      ])
                      .png()
                      .toFile(outPath)
                    sendUrl = outPath
                  }
                }
              } catch (e) {
                console.error("[WhatsApp] image composite failed:", e)
              }
              await (sock as any).sendMessage(jid, { image: { url: sendUrl }, caption })
            }
          } catch (e) {
            console.error("[WhatsApp] Admin distribute failed:", e)
            try {
              const { sendWhatsAppMessage } = await import("@/lib/whatsapp/service")
              for (const code of created) {
                await sendWhatsAppMessage(user.phone, `🎁 *New Coupon Assigned*\n\n*Offer:* ${offer.title}\n*Sponsor:* ${offer.sponsor?.name || "Sponsor"}\n*Code:* ${code}\n*Discount:* ${offer.discountValue}${offer.discountType === "PERCENTAGE" ? "%" : " flat"}\n*Valid till:* ${new Date(offer.validTo).toLocaleDateString("en-IN")}\n${offer.terms ? `*Terms:* ${offer.terms}\n` : ""}\nUse this code when booking on Strikora.\n🌐 https://strikora.in`)
              }
            } catch {}
          }
        }

        return { distributed: created.length, codes: created }
      }),

    approveAllSponsors: adminProcedure.mutation(async () => {
      const res = await prisma.sponsor.updateMany({ where: { isApproved: false }, data: { isApproved: true, isActive: true } })
      return { approved: res.count }
    }),

    facilities: adminProcedure
      .input(z.object({ page: z.number().default(1), limit: z.number().default(20), isActive: z.boolean().optional() }))
      .query(async ({ input }) => {
        const where: Prisma.FacilityWhereInput = {}
        if (input.isActive !== undefined) where.isActive = input.isActive

        const [facilities, total] = await Promise.all([
          prisma.facility.findMany({
            where,
            include: { owner: { select: { id: true, name: true, email: true } }, _count: { select: { bookings: true, courts: true } } },
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            orderBy: { createdAt: "desc" },
          }),
          prisma.facility.count({ where }),
        ])

        return { facilities, total, page: input.page, totalPages: Math.ceil(total / input.limit) }
      }),

    analytics: adminProcedure.query(async () => {
      const [totalUsers, totalFacilities, totalBookings, totalRevenue, recentBookings] = await Promise.all([
        prisma.user.count(),
        prisma.facility.count(),
        prisma.booking.count(),
        prisma.payment.aggregate({ where: { status: PaymentStatus.SUCCEEDED }, _sum: { amount: true, platformFee: true } }),
        prisma.booking.findMany({ take: 10, orderBy: { createdAt: "desc" }, include: { facility: true, user: true } }),
      ])

      return {
        totalUsers,
        totalFacilities,
        totalBookings,
        totalRevenue: totalRevenue._sum.amount || 0,
        totalPlatformFees: totalRevenue._sum.platformFee || 0,
        recentBookings,
      }
    }),

    payouts: adminProcedure
      .input(z.object({ status: z.nativeEnum(PayoutStatus).optional(), page: z.number().default(1), limit: z.number().default(20) }))
      .query(async ({ input }) => {
        const where: Prisma.PaymentWhereInput = {}
        if (input.status) where.payoutStatus = input.status

        const [payouts, total] = await Promise.all([
          prisma.payment.findMany({
            where,
            include: { booking: { include: { facility: { include: { owner: true } } } } },
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            orderBy: { createdAt: "desc" },
          }),
          prisma.payment.count({ where }),
        ])

        return { payouts, total, page: input.page, totalPages: Math.ceil(total / input.limit) }
      }),

    pendingOwners: adminProcedure
      .input(z.object({ page: z.number().default(1), limit: z.number().default(20) }))
      .query(async ({ input }) => {
        const where: Prisma.UserWhereInput = {
          role: Role.OWNER,
          isVerified: false,
        }

        const [users, total] = await Promise.all([
          prisma.user.findMany({
            where,
            select: { id: true, email: true, name: true, phone: true, createdAt: true },
            skip: (input.page - 1) * input.limit,
            take: input.limit,
            orderBy: { createdAt: "desc" },
          }),
          prisma.user.count({ where }),
        ])

        return { users, total, page: input.page, totalPages: Math.ceil(total / input.limit) }
      }),

    verifyOwner: adminProcedure
      .input(
        z.object({
          userId: z.string(),
          action: z.enum(["VERIFY", "REJECT"]),
        })
      )
      .mutation(async ({ input }) => {
        const user = await prisma.user.findUnique({
          where: { id: input.userId },
        })

        if (!user) throw new Error("User not found")
        if (user.role !== "OWNER") throw new Error("Only owner accounts can be verified")

        if (input.action === "VERIFY") {
          return prisma.user.update({
            where: { id: input.userId },
            data: { isVerified: true },
          })
        }

        // REJECT: delete the unverified owner account
        return prisma.user.delete({
          where: { id: input.userId },
        })
      }),
   })