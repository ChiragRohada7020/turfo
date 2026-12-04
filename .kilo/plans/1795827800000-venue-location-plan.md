# Plan: Facility Location Requirement for Book at Venue

## Goal
Ensure that only facilities whose location was captured via "Use My Location" (i.e., have latitude/longitude) appear on the Book at Venue page. Facilities without coordinates must never be shown there, regardless of city fallback.

## Current State
- Facility form (`new/page.tsx`, `[id]/edit/page.tsx`) captures lat/lng only via "Use My Location" button (manual entry leaves them null).
- Backend `facilities.list`: when player coords provided, excludes facilities without valid coords. When no coords provided, falls back to city filter and includes no-coords facilities.
- Backend `walkIn`: requires player lat/lng; checks facility coords within 1 km.

## Problem
When player location is unavailable, the city fallback in `facilities.list` includes facilities without coordinates, violating the requirement.

## Required Changes

### 1. Backend `facilities.list` (src/server/api/routers/app.ts)
- When `hasCoords` is false (no player lat/lng) AND a city filter is applied, still exclude facilities without valid (non-zero) latitude/longitude.
- Concretely: in the filter, if facility has no valid coords, return false always (not city-match fallback).
- This ensures Book at Venue only ever shows facilities with captured locations.

### 2. Frontend `book-at-venue/page.tsx`
- No change needed for filtering (backend handles it).
- Ensure the "Use My Location" flow is the only way lat/lng is set (already true; manual form does not set lat/lng).
- Optionally display a message when no facilities are found due to missing location: "No venues with location data available."

### 3. Facility form (optional UX)
- Add a hint under the location section: "Location is required for Book at Venue. Use 'Use My Location' to capture it."
- Do not make lat/lng a hard required field in schema (to avoid breaking existing facilities), but the filtering handles exclusion.

### 4. Migration / data
- Existing facilities with lat/lng = 0 or null remain in DB but are excluded from Book at Venue.
- No data migration required.

## Validation
- Create a facility without "Use My Location"; confirm it does not appear on Book at Venue (both with and without player coords).
- Create a facility with "Use My Location"; confirm it appears when player is within 1 km.
- Confirm walk-in booking still rejects when player is > 1 km away.

## Risks
- Owners who never use "Use My Location" will have their facilities invisible on Book at Venue. This is intended per requirement.
- Dashboard explore still uses city filter and may show no-coords facilities (acceptable; user only asked about venue page).

## Files to Touch
- src/server/api/routers/app.ts (facilities.list filter)
- src/app/book-at-venue/page.tsx (optional empty-state message)
- src/app/(dashboard)/dashboard/facilities/new/page.tsx, [id]/edit/page.tsx (optional hint)
EOF
echo "plan written"