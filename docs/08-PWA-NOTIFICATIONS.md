# 08 — PWA and Notifications

## 1. PWA

- Web app manifest with name, short name, icons and theme.
- Installable on supported browsers.
- Service worker via Vite PWA plugin.
- Cache static app shell/assets.
- Controlled update prompt; do not silently strand user on stale app.
- Offline fallback.
- HTTPS required.
- Test iOS Safari installed PWA and Android Chrome separately.

## 2. Offline policy

MVP offline is limited:
- Cache static assets.
- Optionally cache non-sensitive public recipes.
- Do not cache health data.
- Do not cache private household data in generic service-worker caches.
- No offline write queue in first release.
- Clearly communicate when actions require connection.

## 3. Push architecture

- Browser requests permission only after a clear user action/context.
- Store push subscription per user/device.
- VAPID private key server-side only.
- Subscription endpoint and keys treated as sensitive.
- Support unsubscribe and expired subscription cleanup.
- Server sends pushes through trusted function/worker.
- Do not send sensitive health content in push payload.
- Prefer generic notification text for private reminders.

## 4. Notification data model

Notification:
- recipient user
- type
- resource reference
- title/body template or safe generic payload
- created/scheduled/sent/read timestamps
- delivery channel/status
- deduplication key

Preferences:
- category enabled/disabled
- channel preference
- quiet hours
- timezone

Push is the principal external channel selected for the product. In-app notification center remains useful for history and users who deny push permission. Email is not a general notification channel in MVP; transactional authentication email remains managed by Supabase/provider.

## 5. Scheduled jobs

Use one authoritative scheduler/queue approach for each job class. Candidate: Supabase Cron + Edge Function, or Cloudflare Cron Trigger + Worker. Choose after environment review; do not run duplicate schedules.

Jobs:
- pantry expiration scan
- task reminders
- timed activity completion
- pet appointment reminders
- notification delivery retries
- stale push subscription cleanup

## 6. Reliability

- Persist scheduled jobs/events.
- Idempotency key prevents duplicate delivery.
- Retry transient failures with bounded backoff.
- Dead-letter/failure state for repeated failures.
- Record delivery result without logging sensitive payload.
- Re-check recipient authorization and preferences at delivery time.
- Time calculations use household/user timezone explicitly.
- Timed activity completion is determined server-side, not by a browser timer.

## 7. Browser limitations

Push delivery depends on browser/OS permission, installation and platform support. Never promise guaranteed delivery or exact timing. Provide in-app state and explain permission status.
