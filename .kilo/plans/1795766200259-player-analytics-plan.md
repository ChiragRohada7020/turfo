# Plan: Player Analytics & Behavioral Data Collection

## Goal
Collect comprehensive player behavior data (online status, website activity, booking patterns, preferred play times, engagement) and expose it to admins (and optionally owners/sponsors) via the existing admin user detail page. No redesign of core flows. Players are not blocked; tracking is passive.

## Scope
- Track user sessions, page views, and booking events.
- Store last-seen/online status on User.
- Aggregate booking-derived insights (games played, total minutes, best booking hour/day, preferred sports).
- Surface data in admin user detail page (`/admin/users/[id]`).
- Optional: owner-facing player insights for their facility players (v2).

## Out of Scope
- Real-time WebSocket presence (use 60s polling heartbeat).
- Cross-device fingerprinting.
- GDPR consent UI (assume platform terms cover analytics; add a privacy note).
- Storing raw IP addresses (store hashed or omit).

## Decisions
1. **Minimal schema**: Add `lastSeenAt`, `lastActiveAt` to User; add `UserActivity` model (type enum, metadata Json, createdAt). No UserSession table in v1.
2. **Heartbeat**: Client POSTs `/api/activity/heartbeat` every 60s while document visible. Server updates `User.lastSeenAt`.
3. **Page views**: Client POSTs `/api/activity/pageview` on route change (debounced 2s). Store path + referrer.
4. **Booking events**: Log in `bookings.create` and `bookings.walkIn` mutations (BOOKING_CREATED) and `bookings.cancel` (BOOKING_CANCELLED).
5. **Login/logout**: Log LOGIN on auth success; LOGOUT optional (hard to detect reliably — skip in v1).
6. **Online status**: `lastSeenAt` within 5 min = Online; 5-30 min = Away; else Offline.
7. **Best play time**: Aggregate booking `startTime` into hour-of-day and day-of-week histograms.
8. **Engagement score**: Compute from (bookings*10 + pageViews + reviews) capped at 100. Store on User? Compute on read.
9. **Privacy/access**: Admin-only in v1. Owner/sponsor access deferred to v2 (requires facility-scoped filtering).
10. **Retention**: Keep activity logs 90 days; nightly cron deletes older rows.
11. **Consent**: Add a one-line note in privacy policy about analytics.

## Data Model (Prisma)

```prisma
enum ActivityType {
  PAGE_VIEW
  LOGIN
  BOOKING_CREATED
  BOOKING_CANCELLED
  OFFER_REDEEMED
  SEARCH
  FACILITY_VIEW
}

model UserActivity {
  id        String       @id @default(cuid())
  userId    String
  user      User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  type      ActivityType
  metadata  Json?
  createdAt DateTime     @default(now())
  @@index([userId, createdAt])
  @@index([createdAt])
}

// Add to User:
// lastSeenAt    DateTime?
// lastActiveAt  DateTime?
// userActivities UserActivity[]
```

## Tasks

### T1: Schema migration
- Edit `prisma/schema.prisma`: add fields + model + enum + relation.
- Run `npx prisma migrate dev --name add_user_activity`.
- Backfill: `UPDATE "User" SET "lastSeenAt" = "createdAt"` (optional).
- Add index on `UserActivity(userId, createdAt)`.

### T2: API routes (new files)
- `src/app/api/activity/heartbeat/route.ts` (POST, auth required): update `User.lastSeenAt = now()`, `lastActiveAt = now()`. Return `{ ok: true }`.
- `src/app/api/activity/pageview/route.ts` (POST, auth required): body `{ path, referrer? }`. Create `UserActivity` (PAGE_VIEW) with metadata `{ path, referrer }`. Throttle: skip if last PAGE_VIEW for same path within 30s.

### T3: Client tracking component
- Create `src/components/ActivityTracker.tsx` (client):
  - On mount: send pageview for current path.
  - On pathname change: send pageview (debounced 2s).
  - Heartbeat: `setInterval` 60s while `document.visibilityState === "visible"`.
  - Cleanup on unmount.
- Mount in `src/app/layout.tsx` inside `<Providers>` (only when session exists). Use `useSession`.
- Respect `navigator.doNotTrack`.

### T4: Booking event logging
- In `bookings.create` mutation (app.ts): after creating booking, `prisma.userActivity.create({ type: "BOOKING_CREATED", metadata: { bookingId, facilityId, sport, duration } })`.
- In `bookings.walkIn`: same.
- In `bookings.cancel`: log `BOOKING_CANCELLED` with `{ bookingId }`.

### T5: Login tracking
- In auth `authorize` (both credentials and phone), after successful user lookup/creation, create `UserActivity` LOGIN with metadata `{ method: "email"|"phone" }`. (Best-effort; wrap in try/catch.)

### T6: Aggregation in admin.getUser
- Add to select: `lastSeenAt`, `lastActiveAt`.
- Compute:
  - `onlineStatus`: "online" if lastSeenAt within 5 min, "away" if within 30 min, else "offline".
  - `bookingHourHistogram`: array[24] counts from bookings.startTime.
  - `bestBookingHour`: hour with max count.
  - `bookingDayHistogram`: array[7] counts.
  - `bestBookingDay`: day with max count.
  - `preferredSports`: top 3 sport types from facility.sportTypes of booked facilities.
  - `totalPageViews30d`: count of PAGE_VIEW activities in last 30 days.
  - `topPaths`: top 5 most visited paths (last 30d).
  - `recentActivities`: last 20 UserActivity rows (type, metadata, createdAt).
- Return these in the response.

### T7: Admin user detail UI
- Add "Activity & Insights" section to `/admin/users/[id]`:
  - Online status badge (green/yellow/gray) + "Last seen X ago".
  - Best booking hour (e.g., "6:00 PM") and best day.
  - Preferred sports (chips).
  - Total page views (30d).
  - Recent activity timeline (last 20) with type icons and timestamps.
- Keep existing sections (profile, KPIs, booking history).

### T8: Retention cron
- Add `/api/cron/cleanup-activity` route (protected by secret) that deletes `UserActivity` rows older than 90 days.
- Add to pm2 cron or external scheduler (document in deployment notes).

### T9: Validation
- Typecheck, build, restart.
- Verify heartbeat updates `lastSeenAt`.
- Verify pageview creates activity row.
- Verify booking creates BOOKING_CREATED.
- Verify admin detail shows online status + best hour + timeline.
- Verify retention cron deletes old rows.

## Risks
- Heartbeat increases DB writes: throttle to 60s, skip when tab hidden.
- Privacy: disclose analytics in privacy policy; allow admin opt-out flag (future).
- Performance: index `(userId, createdAt)` and `(createdAt)` for cleanup.
- Client tracking must not block page render (fire-and-forget fetch).

## Migration
- `npx prisma migrate dev --name add_user_activity`.
- Backfill `lastSeenAt = createdAt` for existing users (optional, via SQL).
- Deploy cron entry.

## Open Questions
1. Should owners/sponsors see player activity or admin-only in v1? **Recommendation: admin-only v1; owner/sponsor deferred to v2 with facility-scoping.**
2. Retention period? **Recommendation: 90 days for activity logs; keep aggregates indefinitely.**
3. Should we track anonymous visitors? **Recommendation: no, only authenticated users (avoid PII/scope creep).**
4. Consent notice in privacy policy? **Recommendation: yes, add one line.**

## Implementation Order
T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9

## Files to Touch
- prisma/schema.prisma
- src/app/api/activity/heartbeat/route.ts (new)
- src/app/api/activity/pageview/route.ts (new)
- src/app/api/cron/cleanup-activity/route.ts (new)
- src/components/ActivityTracker.tsx (new)
- src/app/layout.tsx
- src/server/api/routers/app.ts (bookings + admin.getUser)
- src/lib/auth/config.ts (login tracking)
- src/app/admin/users/[id]/page.tsx
- prisma/migrations (generated)
EOF
echo "plan refined"