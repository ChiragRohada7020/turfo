# Plan: Sponsor Coupon Analytics & Data Collection

## Goal

Make sponsor coupon data (which coupon, when issued/distributed, when redeemed, month/date/time) queryable for analytics for sponsors and admins. Build on existing `OfferRedemption` rows; add indexes and aggregation endpoints/UI.

## Scope

- Sponsor-facing coupon analytics (their offers only).
- Admin-facing platform-wide coupon analytics.
- No new transactional flows; tracking is passive/derived.

## Out of Scope

- Cross-sponsor attribution/ROI beyond coupon redemption.
- Real-time streaming; use polling/queries.

## Data Model

Existing `OfferRedemption` already stores:
- `offerId`, `userId`, `bookingId?`
- `status` (ACTIVE/REDEEMED/EXPIRED)
- `redeemedAt` (distribution/issue time)
- `usedAt` (redemption time)
- `discountApplied`

Add indexes (via migration/db push):
- `@@index([offerId, redeemedAt])`
- `@@index([offerId, usedAt])`
- `@@index([userId, redeemedAt])`
- `@@index([status, usedAt])`

Optional: add `source String?` to `OfferRedemption` to record distribution channel (PERSONALIZED/MANUAL/CAMPAIGN) if desired; default null.

## Tasks

### T1: Indexes
- Edit `prisma/schema.prisma` OfferRedemption indexes.
- Apply via `npx prisma db push` (or migrate).
- Backfill not needed.

### T2: Aggregation endpoints
- Add to offers router:
  - `sponsorCouponAnalytics` (sponsorProcedure): scope to sponsor's offers.
  - `adminCouponAnalytics` (adminProcedure): platform-wide, optional sponsorId filter.
- Return:
  - totals: distributed, redeemed, expired, redemptionRate
  - byMonth: last 12 months { month, distributed, redeemed }
  - byHourOfDay: number[24] redemption counts
  - byDayOfWeek: number[7]
  - topCoupons: top 10 offers by redemptions { offerId, code, title, distributed, redeemed, rate }
  - recentEvents: last 50 OfferRedemption rows with user, offer, status, redeemedAt, usedAt, discountApplied

### T3: Event logging (optional, best-effort)
- In `/api/offers/verify` after marking REDEEMED, create `UserActivity` (OFFER_REDEEMED) for the redeeming user with metadata { offerId, couponCode, discountApplied }.
- Wrap in try/catch.

### T4: UI
- Sponsor dashboard: add "Coupon Analytics" section using new endpoint (month chart, hour chart, top coupons, recent events).
- Admin: add `/admin/offers` (or extend admin dashboard) showing platform-wide coupon analytics and filters.

### T5: Validation
- Typecheck, build, restart pm2, smoke test endpoints.

## Risks

- Aggregations over large OfferRedemption sets; indexes mitigate.
- Month grouping must use DB/JS consistently (UTC vs IST). Use IST for month buckets to match business.
- Admin pages currently absent; keep scope minimal if time-constrained (endpoints first).

## Open Questions

1. Should analytics be sponsor-only, admin-only, or both? Recommendation: both, scoped.
2. Is `source` channel tracking needed in v1? Recommendation: defer; derive from redemption existence.
