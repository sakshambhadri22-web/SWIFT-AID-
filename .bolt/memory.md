# Project memory

## Product intent & audience

- Real-time emergency transport tracking experience for patient, driver, and admin views.
- The SOS workflow must function immediately and offline-friendly, without depending on browser GPS permission or a live GPS fix.
- Patient and driver locations remain distinct so route, matching, and map presentation are meaningful in both local testing and future multi-device use.
- Current cross-device driver synchronization is not implemented; the workflow remains primarily local browser state.

## Brand personality & voice

- Production-oriented, clear, and reassuring during emergency actions.
- Avoid alarming users when location services are unavailable; communicate GPS state as secondary telemetry rather than a blocking failure.
- Route, distance, ETA, and tracking state should remain understandable even when using predefined fallback coordinates.

## Visual design & UX direction

- Leaflet remains the primary tracking surface.
- Patient and driver markers should remain visually distinct:
  - Patient: red pulsating beacon.
  - Driver: distinct vehicle/cab icon.
- When both coordinates exist, frame both points and the connecting road with `fitBounds` and generous padding instead of tightly centering one marker.
- Show the OSRM road route and a map banner with dynamic distance and ETA.
- Preserve live telemetry, follow/recenter behavior, GPS recovery controls, and non-obscuring status patterns.
- Red location-error alert banners have been removed. GPS availability may still appear as a passive status indicator (for example, “Offline”) with an optional recovery action; it must not block SOS or map use.
- Use existing project UI conventions, Tailwind, and Lucide icons; avoid another UI dependency.

## Decisions, constraints & rationale

- SOS now triggers immediately with predefined coordinates and does not request browser GPS permission or wait for a fix.
- Default coordinates:
  - Patient: `[30.3165, 78.0322]` (Dehradun center)
  - Driver: `[30.3300, 78.0450]` (approximately 2 km away)
  - Hospital: `[30.3400, 78.0550]`
- Patient location failures, blocked permission, and timeouts silently use the default patient point rather than throwing UI errors.
- Driver location uses live GPS when available; denied, unavailable, or missing GPS falls back to the default driver point.
- Route initialization, map view, hospital placement, and driver matching must work from the fixed coordinates without browser popups.
- Patient and driver coordinates remain separate state values; never reuse one client geolocation value for both roles.
- Existing routing services and public map tiles remain in use. Route calculation should avoid unnecessary public-service requests.
- Actual database tables are `sos_alerts` and `drivers`; requested `responders` and `emergency_requests` tables do not exist in the current schema.
- Multi-device synchronization through database/realtime transport remains deferred until schema and ownership flow are confirmed.
- Location helper logic is centralized and wired into the store/map/panel flow.
- Type-check and production build pass after the fallback changes. Real-device GPS, map rendering, and route behavior remain unverified.

## Open questions & assumptions

- Decide whether passive GPS status text and the “Enable GPS” recovery button should remain visible or be removed entirely now that GPS is non-blocking.
- Confirm the production realtime transport and schema for driver coordinates from a driver session/row and patient coordinates from an SOS record.
- Determine how `sos_alerts` and `drivers` should replace the absent `responders`/`emergency_requests` model without prematurely changing database behavior.
- Validate fixed-coordinate marker separation, `fitBounds` padding, OSRM routing, ETA, and silent fallback on actual mobile hardware and offline-like conditions.
- Confirm whether the default driver point follows a suitable nearby road/landmark and whether hospital placement is appropriate for the intended map area.
- Determine behavior for stale, inaccurate, or intermittently unavailable live driver GPS after fallback has been activated.
- Assess public tile and OSRM service limits before production scale.