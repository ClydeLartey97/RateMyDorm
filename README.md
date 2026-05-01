# RateMyDorm

RateMyDorm is a Rate My Professors-style residence hall review app, built around dorms, room types, and university housing terminology.

The app is NYU-first: it preloads New York University residence halls from NYU's public residence hall listings, then lets users search for other universities globally, add missing schools, add missing dorms, suggest room types, and leave room-type-specific reviews.

## Features

- NYU residence hall directory loaded first
- Global university search and manual school submission
- Add missing dorms with verification evidence
- Room-type inventories per dorm, including school-specific terms like single studio, double in suite, double in apartment, duplex triple, and private bedroom
- Room-type-specific ratings and review filtering
- Score breakdowns for rooms, bathrooms, cleanliness, quiet, social life, location, amenities, value, and safety
- Pros, cons, tags, helpful votes, flags, and would-live-again percentages
- Pending verification states for community-added schools, dorms, and room types
- LocalStorage persistence for community submissions and reviews

## NYU Data Sources

- NYU Residence Halls: https://www.nyu.edu/students/student-information-and-resources/housing-and-dining/on-campus-living/residence-halls.html
- NYU Residence Hall Floor Plans: https://housing.nyu.edu/residencehalls
- NYU Law Housing: https://www.law.nyu.edu/housing/on-campus/residence-halls

## Tech Stack

- React
- Vite
- Lucide React icons
- CSS

## Getting Started

Install dependencies:

```bash
npm install
```

Start the dev server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Preview a production build:

```bash
npm run preview
```

## Notes

This version is a client-side prototype. Reviews, added universities, added dorms, helpful votes, and verification submissions are stored in the browser with LocalStorage.

A production version should add:

- user accounts
- school email verification
- moderation/admin review queues
- server-side dorm and university data
- duplicate detection
- image uploads
- abuse prevention
- database-backed review history
