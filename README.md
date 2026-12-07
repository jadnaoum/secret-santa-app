# Secret Santa

A Secret Santa app I built for my family. It runs the draw, keeps family members from drawing each other, and reveals each person's match with a short video on their phone. Nobody needs an account or a password.

Built with Next.js 16, React 19, Tailwind CSS v4, shadcn/ui and Firebase (Firestore + Cloud Messaging). Hosted on Vercel.

## How it works

**For the organizer**
- Keep a family roster and put people in household groups. People in the same group never draw each other.
- Start a draw: pick who's playing and press one button. Everyone who has notifications on gets a push notification.
- Watch progress per person: 📲 app installed, 🔔 notifications on, 👁️ seen their match. Re-send the notification, or copy someone's link to send it by hand.

**For each family member**
- Everyone gets one permanent personal link. A setup guide helps them add the app to their home screen, then turn on notifications, one step at a time.
- When the draw is ready, they get a notification. Tapping it opens a full-screen video that ends on the person they're buying for.

## Things worth a look

- **Login without accounts.** Each person's page lives behind an unguessable token in their URL. The organizer dashboard uses a token kept in an environment variable and checked with a constant-time comparison.
- **The draw** ([`src/lib/draw.ts`](src/lib/draw.ts)) is a pure TypeScript function. It shuffles everyone into one circle and has each person give to the next. It retries until no one sits next to someone from their own household. That gives one big loop, so two people never just swap gifts. 19 unit tests cover it ([`draw.test.ts`](src/lib/draw.test.ts)).
- **Atomic writes.** The draw is computed in memory, then the draw and every participant are written in a single Firestore batch. A failed draw leaves nothing behind.
- **A home-screen app per person.** Each personal page links its own web app manifest ([`src/app/m/[token]/manifest/route.ts`](src/app/m/%5Btoken%5D/manifest/route.ts)), so the home-screen icon opens *that person's* page.
- **A setup guide that checks the phone's real state** ([`src/components/setup-guide.tsx`](src/components/setup-guide.tsx)):
  - One-tap install on Android and desktop Chrome, using an install prompt captured early in the page.
  - A visual tutorial on iPhone, which has no install API.
  - Help for blocked notifications and for links opened inside apps like WhatsApp.
  - 📲 and 🔔 are recorded only once they're true (opened from the home screen; a push token saved), so the organizer sees who can actually be reached.
- **Push notifications** go through Firebase Cloud Messaging from the server. Dead tokens are deleted when a send fails, and the service worker opens the right page when someone taps a notification.
- **Private videos** ([`src/lib/reveal-videos.ts`](src/lib/reveal-videos.ts)). The list of videos is server-only, so the browser only ever receives its own receiver's video. File names carry random tags so nobody can guess another person's. The reveal starts on a tap, because iPhones only allow sound after a tap, and falls back to muted with a "Sound on" button.
- **Built for phones.** Heights use `dvh`, pages keep content above Android's gesture bar, and the snow and confetti animations turn off with Reduce Motion.

## Running it

1. Create a Firebase project with Firestore and Cloud Messaging, plus a web app and a service account.
2. Copy `.env.local.example` to `.env.local` and fill it in.
3. Put the same web config into `public/sw.js`, since service workers can't read environment variables.
4. Run:

```bash
npm install
npm run dev
```

The organizer dashboard is at `/organizer/<ORGANIZER_TOKEN>`.

Firestore security rules can stay fully locked. All reads and writes go through the Admin SDK on the server ([`src/lib/db.ts`](src/lib/db.ts)).

**Reveal videos are optional.** Without them, everyone gets a polaroid-style reveal with the receiver's name. To use videos, put one per person in `public/reveal/` and list them in `src/data/reveal-videos.json`.

```bash
npx vitest run   # draw algorithm tests
```

## Layout

```
src/app/organizer/[token]/   organizer dashboard: family, draws, draw status
src/app/m/[token]/           each person's permanent page + personal manifest
src/app/p/[token]/           the reveal
src/app/actions.ts           server actions (family, draws, notifications)
src/lib/db.ts                all Firestore access
src/lib/draw.ts              the draw algorithm
src/components/setup-guide.tsx   install + notification setup
public/sw.js                 service worker: push notifications + static asset cache
```
