# Plan: SEO Blog Content for Turf & Game Booking (Strikora)

**Goal:** Improve organic Google visibility for "book a turf" / "book a game" related searches via high-quality, non-manipulative static blog content and SEO features.

**Plan file:** `.kilo/plans/1796186286691-turf-booking-seo-blogs-plan.md`

---

## 1. Current State (Audit Findings)

### Already supported — do NOT duplicate
| Feature | Location | Status |
|---|---|---|
| Static blog posts | `src/lib/blogs.ts` (17 posts) | Exists — many already about turf booking, Pachora, Jalgaon, cricket, football, badminton, pickleball, PS5 gaming |
| Dynamic blog posts (DB) | `prisma/schema.prisma` `BlogPost` model | Exists |
| Blog listing page | `src/app/blogs/page.tsx` | Exists |
| Blog detail page + metadata + OG | `src/app/blogs/[slug]/page.tsx` | Exists |
| Blog trpc router | `src/server/api/routers/app.ts` (blogs.list, blogs.getBySlug) | Exists |
| Sitemap incl. blogs | `src/app/sitemap.ts` | Exists |
| Robots.txt | `src/app/robots.ts` | Exists |
| Metadata, OG, Twitter, JSON-LD | `src/app/layout.tsx` | Exists (Org, WebSite, LocalBusiness) |
| Related venues | `src/app/facility/[id]/page.tsx` | Exists |
| Search directory | `src/app/search/` | Exists |
| Reviews model | `prisma/schema.prisma` `Review` (rating, comment, facilityId, bookingId) | Exists |
| Auto-blog on facility create | `src/server/api/routers/app.ts:596` | Exists |

### Genuinely missing / low value
1. No breadcrumb navigation on facility or blog pages.
2. No facility-specific structured data (Facility/Event schema) — only org-level JSON-LD in layout.
3. No dynamic FAQ sections on venue/blog pages.
4. No automated SEO health monitoring (broken links, duplicate content, metadata audits).
5. Near-duplicate blog posts exist (e.g. `online-turf-booking-guide` vs `how-to-book-turf-online-pachora`; `weekend-sports-pachora` vs `weekend-turf-booking-pachora-guide`).

---

## 2. What the user is asking for (and what is realistic)

### User wants:
- Static blogs about "turf booking" and "games booking"
- Website at #1 on Google for "book a turf" / "book a game"
- Specific keywords/names to insert in blogs

### What I cannot and will not do (per restrictions):
- **Cannot guarantee #1 Google ranking.** Ranking depends on domain authority, backlinks, user engagement, location, competition, and many factors outside this codebase. No code change can promise position #1.
- **No manipulative SEO:** no keyword stuffing, no fake reviews/activity, no thin or duplicate content, no hidden text, no doorway pages.
- **"Any names to rank first" is not viable.** Google demotes thin, low-quality, keyword-stuffed content. Content must be genuinely useful to users.
- **Do not change frontend/backend architecture or DB structure** unless absolutely necessary for an approved feature.

---

## 3. Recommended static blog posts (high-value, non-manipulative)

These target real user intent around booking turfs and games. Titles use the target phrases naturally (not stuffed). All content must be original and useful.

### Tier 1 — Direct booking intent (highest priority)
1. `how-to-book-a-turf-online` — "How to Book a Turf Online: Step-by-Step Guide"
   - Target: "book a turf", "book turf online", "online turf booking"
   - Content: finding turfs, comparing prices, checking availability, payment, confirmation
2. `book-a-game-online` — "How to Book a Game Online: Football, Cricket & Badminton"
   - Target: "book a game", "book game online", "sports game booking"
   - Content: booking different sports, slot selection, team bookings

### Tier 2 — Location + booking (local intent)
3. `book-turf-pachora` — "Book a Turf in Pachora: Venues, Prices & Slots"
4. `book-turf-jalgaon` — "Book a Turf in Jalgaon: Football, Cricket & Badminton Courts"
5. `book-turf-near-me` — "Book a Turf Near You: Find Sports Grounds in Your City"

### Tier 3 — Informational / comparison (supporting content)
6. `turf-booking-vs-phone-call` — "Turf Booking Online vs Phone Calls: Which Is Better?"
7. `best-time-to-book-turf` — "Best Time to Book a Turf: Morning vs Evening Slots"
8. `group-turf-booking-teams` — "Group Turf Booking for Teams & Tournaments"

**Note:** Do NOT create new posts that duplicate existing ones. Check `src/lib/blogs.ts` first — posts like `online-turf-booking-guide`, `how-to-book-turf-online-pachora`, `book-turf-online-vs-phone-call`, `best-time-book-turf-pachora`, `weekend-turf-booking-pachora-guide`, `group-turf-booking-team-tournament` already cover similar ground. New posts should add distinct value or target distinct keyword clusters (e.g., "book a game", nearby cities not yet covered).

---

## 4. SEO features to implement (prioritized by actual SEO value)

### Priority A — High impact, low risk
1. **Breadcrumb navigation** on facility detail and blog detail pages (helps Google understand site structure; improves CTR in search results).
2. **Facility-specific structured data** (JSON-LD `SportsActivityLocation` / `LocalBusiness` + `Event` for tournaments) on facility pages.
3. **Deduplicate / consolidate near-duplicate blog posts** — merge or canonicalize similar posts to avoid thin/duplicate content issues.

### Priority B — Medium impact
4. **Image SEO** — descriptive, unique `alt` text on facility gallery images (not just facility name); image compression via Next.js `Image` with `sizes`/`quality`.
5. **Dynamic FAQ section** on facility pages based on genuine facility/sport info (not fabricated).

### Priority C — Lower impact / operational
6. **Automated SEO health monitoring** — periodic check for broken links, missing metadata, duplicate titles, structured data errors (can be a script/CI check, not user-facing).
7. **Social sharing buttons** on facility and blog pages (Open Graph already exists; add native share UI).

---

## 5. How ranking actually improves (realistic, non-manipulative)

- **Relevant, original content** that answers user questions (booking steps, prices, locations, sports types).
- **Fast, crawlable site** (Next.js, sitemap, robots.txt already in place).
- **Mobile-friendly, fast-loading pages** (Next.js + Image optimization).
- **Internal linking** — link blogs to relevant facility pages and vice versa (contextual, not excessive).
- **Earned backlinks & citations** from local sports directories, venue owners, community sites — outside scope of code changes.
- **Google Search Console** — submit sitemap, monitor impressions/clicks/CTR, fix indexing issues.
- **User engagement** — real bookings, repeat visits, low bounce rate signal quality to Google.

**Timeline expectation:** SEO results take weeks to months. No code change produces overnight #1 ranking.

---

## 6. Validation & success metrics

- Google Search Console: impressions, clicks, average position for "book a turf", "book a game", "turf booking" queries.
- Organic traffic growth (via analytics).
- Organic booking conversions (users arriving from search who complete a booking).
- Sitemap submitted and indexed in GSC.
- No duplicate title/meta descriptions across blog posts.
- Structured data validated via Rich Results Test.

---

## 7. Files to touch (if implementation proceeds)

- `src/app/blogs/page.tsx` — add breadcrumb
- `src/app/blogs/[slug]/page.tsx` — add breadcrumb + FAQ section + structured data
- `src/app/facility/[id]/page.tsx` — add breadcrumb + facility JSON-LD + FAQ
- `src/lib/blogs.ts` — add new distinct blog posts (Tier 1-3), avoid duplicates
- New scripts or middleware for SEO health monitoring (optional, CI-based)

---

## 8. Open questions (to resolve before implementation)

1. Which of the Tier 1 blog posts should be created first, given existing similar posts in `src/lib/blogs.ts`?
2. Should the SEO health monitoring be a one-time script, a CI check, or a scheduled job?
3. Is the user open to merging/de-duplicating existing near-identical blog posts rather than adding more?

---

**Next step:** Implementation-capable agent should execute the Priority A items (breadcrumbs, facility structured data, dedupe review) and add 2-3 distinct blog posts from Tier 1, then verify with `npm run lint` and `npm run typecheck`.