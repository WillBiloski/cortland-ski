# Cortland Ski

An unofficial iPhone and Android app for Greek Peak in Cortland, NY. See what's open, record your ski days, and race your friends down each trail. It isn't made or endorsed by the resort.

| Mountain | Map | A ski day | Track |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/mountain.jpg" width="200" alt="Open trails, running lifts and snow"> | <img src="docs/screenshots/map.jpg" width="200" alt="Trails, lifts and friends over satellite pictures"> | <img src="docs/screenshots/ski-day.jpg" width="200" alt="A day's runs drawn on the mountain, with its totals"> | <img src="docs/screenshots/track.jpg" width="200" alt="Season totals and past ski days"> |
| **Trail times** | **Compare runs** | **Dining** | **Dark mode** |
| <img src="docs/screenshots/trail-times.jpg" width="200" alt="Fastest times on each trail"> | <img src="docs/screenshots/compare.jpg" width="200" alt="Two runs down the same trail, compared by speed"> | <img src="docs/screenshots/dining.jpg" width="200" alt="Places to eat that are open now"> | <img src="docs/screenshots/mountain-dark.jpg" width="200" alt="The Mountain tab in dark mode"> |

The people in these pictures are the app's made-up [test profiles](#try-it-with-made-up-friends).

## Features

**Conditions**
- Open trails, running lifts and snow depth, read from greekpeak.net by the phone itself
- Trails grouped by difficulty, with search and filters for open, groomed, night skiing and parks
- Summit and base weather, and radar with a headline that says whether anything is falling
- Tickets, specials, rentals, lessons and hours

**Map**
- Every trail and lift, coloured by difficulty and faded when closed. Tap one for its name and status
- Faces up the hill, like the resort's own trail map, which is one tap away
- A drawn map that works without a signal

**Ski days**
- Records runs, lifts, speed and vertical, and works out which trails each run used
- Keeps going with the phone locked, and stops by itself when you leave (needs a full build, see below)
- Season totals, badges, a trail collection, and a picture of any day to share

**Friends**
- Add people by username and see who's on the mountain, if they choose to share it
- Fastest times on every trail, and season totals. Tap a run to compare speed all the way down
- Private backup, so a new phone gets your ski days back

**Dining**
- What's open right now, this week's hours, menus, weekly specials and booking

**Alerts**
- Fresh snow, or a trail or lift opening. These need [setting up](#turn-on-alerts) on a server first

Anything the app hasn't been able to read shows **NA**, never made-up or old numbers.

## Stack

| | |
|---|---|
| App | [Expo](https://expo.dev) SDK 58, React Native 0.88, React 19 with the React Compiler |
| Language | TypeScript, in strict mode |
| Screens | Expo Router, with native tabs |
| Maps | react-native-maps. Apple Maps on iPhone, Google Maps on Android |
| Drawing and movement | react-native-svg, Reanimated, Gesture Handler |
| Recording | expo-location and expo-task-manager, in the background |
| On the phone | SQLite, through expo-sqlite |
| Reading greekpeak.net | node-html-parser, on the phone. There is no scraper server |
| Accounts and friends | [Supabase](https://supabase.com): Postgres with row level security, Auth and one Edge Function |
| Weather and radar | Open-Meteo, NOAA, and Iowa State's Mesonet as backup |
| Tests | Jest, and PGlite to test the privacy rules on a real Postgres |

## Run it

You need Node 22.18 or later.

```bash
npm install
npx expo start
```

Scan the code with Expo Go, or press `i` for the iOS simulator.

Expo Go can only record a ski day while the app is on screen. To record with the phone locked you need a full build, on a Mac with Xcode and CocoaPods:

```bash
npx expo run:ios --device --configuration Release
```

`Release` matters: without it the app needs your Mac nearby to start.

There is no web version, because browsers don't let a page read greekpeak.net.

## Try it with made-up friends

When you run the app from your computer, **Settings** ends with a list of test profiles: Ben, Ana, Kai, Zoe and Max. Tap one to be that person. They have ski days, trail times and friends, and Ana is always skiing laps on the live map. Anyone you ask to be friends says yes after five seconds.

They live on the phone, not the server, so nothing you do as one of them reaches real accounts. Signing out brings you back to your own account. Release builds don't include them.

## Turn on Friends

Friends, backup and other people's times need a server. Everything else works without it, including your own trail times. If your copy already has a `.env` file, this is done.

1. Create a free project at [supabase.com](https://supabase.com).
2. Open its SQL editor and run both files in `supabase/migrations/`, in the order of their names.
3. Under **Authentication → Emails**, edit the "Reset password" email so that it includes `{{ .Token }}`. The app asks for that code.
4. Copy `.env.example` to `.env` and fill in the project's URL and publishable key. Never use the secret key here.
5. Restart `npx expo start`.

Supabase's built-in email is only for testing and sends just a few messages an hour. Connect your own email provider under **Authentication → Emails** before you share the app.

Who can see what:

| | Who sees it |
|---|---|
| Season totals, each day's totals, each run's stats and trail times | Friends, unless you turn sharing off |
| Where you are now | Friends, only if you turn it on while recording. It's off again for the next day |
| Backups of your ski days, GPS tracks included | Only you. You can turn backup off, which deletes them |

The server refuses a live position that isn't at Greek Peak, keeps only the latest one, and stops showing it after an hour. The database decides who can read what, so changing the app can't get around it.

## Turn on alerts

Alerts tell you about fresh snow, or when a trail or lift opens. A job on the server reads the resort's report every ten minutes and sends the notifications. You need Friends turned on, a free [Expo](https://expo.dev) account, and a paid Apple Developer account for iPhones.

1. Run `npx eas-cli init` and put the project ID it gives you in `.env` as `EAS_PROJECT_ID`.
2. Put the job on your Supabase project:

   ```bash
   npx supabase login
   npx supabase functions deploy alerts --project-ref YOUR-PROJECT
   ```

3. Under **Integrations** in Supabase, turn on **Cron** and `pg_net`. Then run this in the SQL editor:

   ```sql
   select cron.schedule('ski-alerts', '*/10 * * * *',
     $$ select net.http_post('https://YOUR-PROJECT.supabase.co/functions/v1/alerts') $$);
   ```

4. Make a new build with `npx eas-cli build`, which sets up Apple's side for you. Alerts don't work in Expo Go on Android.
5. For Android, also follow Expo's [Firebase guide](https://docs.expo.dev/push-notifications/fcm-credentials/).

The job can be called by anyone, but it only does something once every four minutes and never says what it found. After changing `server/alerts.ts` or the page reader, run `npm run build:alerts` and deploy it again.

## Check it

```bash
npm run check             # types, lint and all tests
npm run typecheck         # one at a time
npm run lint
npm test
```

| Tests | What they cover |
|---|---|
| `test/scrape.test.ts` | The page readers, against saved copies of the real pages |
| `test/tracking.test.ts` | Finding runs, lifts and trails in simulated GPS tracks |
| `test/uphill.test.ts` | The satellite map lies the same way as the resort's trail map |
| `test/pick.test.ts` | Tapping the map finds the right trail, lift or building |
| `test/timing.test.ts` | Trail times, checked against simulated runs of known length |
| `test/recorder.test.ts` | Starting, stopping and carrying on, with a pretend phone |
| `test/autofinish.test.ts` | Stopping when you leave, but not for a long lunch, and packing tracks for backup |
| `test/board.test.ts` | Places, ties and comparing two runs |
| `test/alerts.test.ts` | What counts as news, and who gets told |
| `test/dining.test.ts` | Whether each place is open, against the saved hours page |
| `test/test-server.test.ts` | The test profiles, and that they never touch your own days |
| `test/live.test.ts` | Live totals, season totals, badges, and that what friends get holds no positions |
| `test/db/friends.mts` | The privacy rules, on a real Postgres |

If the resort changes its site, the affected section shows NA. Run `node scripts/update-fixtures.mjs` to save the new pages, then fix the reader in `src/features/conditions`, `src/features/resort` or `src/features/dining` until the tests pass.

## Where things are

```
src/app/                 screens (the file name is the route)
src/ui/                  shared components and theme
src/features/conditions  snow, lifts and trails from greekpeak.net
src/features/resort      tickets, specials, hours and so on
src/features/dining      places to eat, and working out what's open
src/features/weather     forecast
src/features/radar       radar pictures
src/features/mountain    trail and lift shapes, ground height
src/features/tracking    recording, and working out runs and trail times from GPS
src/features/times       leaderboards and comparing runs
src/features/social      accounts, friends, backup and live positions
src/features/alerts      choosing alerts, and deciding what's news
src/dev/                 the test profiles, made by `npm run build:test-profiles`
src/data/                map data, made by `npm run build:mountain`
docs/screenshots/        the pictures in this file
assets/terrain.png       the offline map, made by `npm run build:terrain`
server/                  the alerts job
supabase/                the database, and the packed alerts job
```

## Release it

Builds use [EAS](https://docs.expo.dev/build/introduction/), and `eas.json` is ready.

```bash
npx eas-cli login
npx eas-cli build --profile preview       # to install on your own devices
npx eas-cli build --profile production    # for the stores
```

- iPhone builds need a paid Apple Developer account.
- Android builds need a Google Maps key in `GOOGLE_MAPS_API_KEY`.
- `.env` isn't uploaded. Add the same settings with `npx eas-cli env:create`.
- Both stores ask for a privacy policy, since the app uses location and has accounts.

## Data

- Conditions and resort details: [greekpeak.net](https://www.greekpeak.net)
- Trail and lift lines: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL
- Ground height: USGS 3D Elevation Program
- Forest on the offline map: USDA Forest Service, Tree Canopy Cover
- Weather: [Open-Meteo](https://open-meteo.com), CC BY 4.0. The free service is for non-commercial use.
- Radar: NOAA, with Iowa State's Mesonet as backup. Its map: Natural Earth and the US Census Bureau
