# Greek Peak Mountain Resort — Mobile App

A fully functional React Native / Expo mobile app mirroring the content of
[greekpeak.net](https://www.greekpeak.net). Runs on iOS, Android, and in a
web browser via Expo Go — no App Store required.

---

## Features

| Tab | What it shows |
|-----|---------------|
| **Conditions** | Snow report snapshot, lift status, full trail list (55 trails) with day/night/surface per trail, difficulty accordion, filter tabs, surface key |
| **Weather** | Live current conditions + 5-day forecast from Open-Meteo (no API key required), wind/humidity/visibility, mountain dress tips |
| **Ski & Ride** | Quick-link buttons, weekly specials, lift tickets & passes, activities accordion (skiing, tubing, waterpark, zip lines…), lessons & programs |
| **Info** | Contact & directions (tap to call/map), hours, mountain statistics, dining guide, lodging options, resort history, social links |

### Live data
- **Weather** — fetched fresh from [Open-Meteo](https://open-meteo.com) on every launch. No API key, free, no rate limits.
- **Conditions** — the app tries to scrape [greekpeak.net/ski-ride/current-conditions/](https://www.greekpeak.net/ski-ride/current-conditions/) through a CORS proxy on launch. If the request succeeds the live weather/surface notes are updated; if not it falls back to the hardcoded season snapshot (55 trails, 8 lifts, full surface codes).
- All external links open greekpeak.net in the device's default browser.

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18 or later |
| npm | 9 or later |
| Expo Go app | Latest (install from App Store / Google Play on your phone) |

You do **not** need Xcode or Android Studio to run the app on a real device.

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npx expo start
```

The terminal prints a QR code.

- **iPhone/iPad** — open the Camera app, scan the QR code → opens in Expo Go.
- **Android** — open the Expo Go app, tap "Scan QR code".
- **Web browser** — press `w` in the terminal (best for quick preview; some RN styles differ).
- **iOS Simulator** — press `i` (requires Xcode).
- **Android Emulator** — press `a` (requires Android Studio + an AVD).

---

## Project structure

```
greek-peak-app/
├── App.js                        # Root: navigation shell + tab bar
├── app.json                      # Expo config
├── babel.config.js
├── package.json
└── src/
    ├── theme.js                  # Colors, typography, spacing tokens
    ├── components/
    │   └── index.js              # DifficultyBadge, StatusPill, SectionHeader,
    │                             #   Card, StatBox, PrimaryButton, OutlineButton,
    │                             #   weatherLabel()
    ├── data/
    │   └── trailData.js          # All 55 trails, 8 lifts, weekly specials,
    │                             #   surface key (from greekpeak.net)
    ├── hooks/
    │   └── useConditions.js      # Data hook: fetches live weather + tries
    │                             #   live conditions scrape, exposes stats
    └── screens/
        ├── ConditionsScreen.js   # Trails & lifts
        ├── WeatherScreen.js      # Weather + forecast
        ├── SkiRideScreen.js      # Activities, passes, lessons
        └── InfoScreen.js         # Contact, stats, dining, lodging, about
```

---

## Branding & style

The app mirrors the Greek Peak website's visual language:

- **Dark navy** (`#1B2A3B`) header and tab bar — matches the site's navigation
- **Red** (`#C8102E`) accent — used for CTAs and the section header bar, same as site's "Book Now" buttons
- **Gold/yellow** (`#F0B429`) highlight — logo secondary color
- **Industry-standard difficulty colors** — green circle, blue square, black diamond, double-black diamond
- Typography: heavy uppercase labels with wide letter-spacing for section headers; clean system sans-serif for body text

---

## Updating trail/lift data

Open `src/data/trailData.js`. The `TRAIL_SNAPSHOT_LIST` array lists all 55 trails.
Each entry has:

```js
{
  name: 'Odyssey',
  difficulty: DIFFICULTY.BLACK,   // GREEN | BLUE | BLACK | DOUBLE_BLACK
  dayOpen: true,
  nightOpen: true,
  surface: 'MG,PP',               // comma-separated surface codes
  groomed: true,                  // shows 🧹 icon in trail list
}
```

Update these at the start of each ski day or whenever the resort's conditions page changes.

---

## Building for production

```bash
# Install EAS CLI (one-time)
npm install -g eas-cli

# Log in to Expo
eas login

# Build for iOS (requires Apple Developer account)
eas build --platform ios

# Build for Android (generates .apk or .aab)
eas build --platform android
```

See [docs.expo.dev/build](https://docs.expo.dev/build/introduction/) for details.

---

## License

Unofficial fan app — not affiliated with Greek Peak Mountain Resort.
All resort data © Greek Peak Mountain Resort.
