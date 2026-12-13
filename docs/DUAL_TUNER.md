# Dual FM + Internet Radio Tuning

REDIO HUB EA will expose two complementary listening paths:

1. **Internet radio (web and Android):** select a station by name or its published FM frequency, then play an approved, healthy HTTPS stream. The frequency field is catalogue search; it does not convert the browser into an RF receiver.
2. **Over-the-air FM (compatible Android hardware only):** a future native adapter must detect a supported FM receiver, request any required platform permissions, tune within the hardware's supported band/region, and expose signal/seek state. If the device has no supported receiver or the hardware API is unavailable, the app must clearly fall back to Internet Radio and must never claim that an FM tune succeeded.

## Important hardware constraint

A website/PWA cannot access a phone's FM radio chip through standard browser APIs. Android FM receiver access is not a universal public API across devices; support depends on chipset, OEM firmware, wired-headset antenna requirements and vendor integration. A generic Android app cannot truthfully promise direct FM reception on every handset. Validate supported device models before implementing or advertising the native tuner.

## Current implementation in this change

- Adds a frequency search field to the station directory. It matches the station's stored frequency metadata, accepts decimal comma or point, and does not invent missing frequencies.
- Adds Swahili and English guidance explaining the hardware requirement.
- Keeps Internet Radio playback separate and dependent on approved, healthy stream URLs.

## Remaining acceptance work

- Populate frequencies only from broadcaster/regulator or other reliable station sources and record provenance.
- Approve and health-check legal official stream URLs; the current seed data has no verified streams, so playback cannot yet pass a real-station end-to-end test.
- Select actual Android handset/chipset targets and confirm an accessible OEM FM API or SDK before building the native FM adapter.
- On supported hardware, test tuning, seek/scan, signal loss, headset/antenna behavior, audio routing, permissions and lifecycle. On unsupported hardware, verify a clear Internet Radio fallback.
- Run lint, typecheck, unit tests, web build, Android Gradle build and physical-device acceptance tests before release.
