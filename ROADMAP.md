# Roadmap

## Google Calendar — Today widget

**Status:** Planned · deferred on 2026-08-08

Show a compact summary of today's Google Calendar events. Adding the widget
should initially show a clear **Connect Google Calendar** state; no calendar
data is requested until the user starts sign-in.

This feature is intentionally deferred until the complete authorization and
public-distribution path can ship together. A login-looking placeholder must
not be added without secure token storage, revocation, error recovery, and a
documented Google Cloud setup.

### Intended experience

- Add **Google Calendar** from the widget gallery.
- Disconnected widget shows one primary **Connect Google Calendar** action.
- Sign-in opens the user's default browser, never an embedded `WKWebView`.
- After consent, return to Oh My Ambient and show today's events in local time.
- Display all-day events first, then timed events with start time, title, and
  optional calendar color; gracefully collapse overflow at small widget sizes.
- Right-click settings provide account status, refresh, disconnect, calendar
  selection when supported, and widget removal.
- Loading, empty-day, offline, expired-session, denied-permission, and API-error
  states must all be distinct and accessible in English and Korean.

### Authorization and privacy requirements

- Use a Google OAuth **Desktop app** client with Authorization Code + PKCE.
- Receive the authorization response on a random loopback address such as
  `http://127.0.0.1:<port>`.
- Request the narrowest Calendar read-only scope that supports the final UI.
  Start with the primary calendar; add calendar-list access only if calendar
  selection is part of the shipped feature.
- Store refresh/access tokens in macOS Keychain, never `localStorage`, source
  files, logs, or the repository.
- Implement token refresh, explicit disconnect, token revocation, and removal
  of cached event data.
- Keep calendar data local to the Mac and cache only the minimum data needed
  for a short offline fallback.
- Provide build-time OAuth client configuration for forks. Do not rely on a
  client secret being confidential in a distributed desktop binary.
- Complete Google OAuth consent-screen branding, privacy-policy, domain, scope
  justification, and verification requirements before public distribution.

### Calendar behavior

- Query the user's current local-day boundaries with correct Calendar timezone
  handling.
- Expand recurring events and sort by start time.
- Handle all-day, multi-day, cancelled, declined, and events without titles.
- Refresh on launch, wake, timezone/day change, manual refresh, and a restrained
  background interval; avoid frequent polling.
- Preserve the last successful result briefly when offline and label it stale.

### Definition of done

- End-to-end connect, consent, refresh, revoke, disconnect, and reconnect flows.
- Tokens verified to persist only in Keychain and to be absent from logs/builds.
- Public OAuth configuration has no unverified-app warning or 100-user cap for
  the requested production scopes.
- Widget works at every supported size and layout mode without scrolling.
- English/Korean copy, keyboard navigation, VoiceOver labels, reduced motion,
  offline behavior, and error recovery are tested.
- Unit tests cover day boundaries, timezones, event normalization, caching, and
  auth state; UI tests cover every connection state.
