# Rate My Dorm

Rate My Dorm is a student-first housing review app inspired by Rate My Professors, but built specifically for residence halls, room types, campus housing language, and the lived details that decide whether a dorm actually works for someone.

## The Dream

The dream is to make student housing transparent before move-in day.

Students should be able to look up a school, compare dorms, filter by the type of room they might actually get, and read reviews from people who lived there. A first-year student should be able to tell the difference between a double in a suite, a triple studio, a private bedroom in an apartment, or a graduate housing unit without digging through scattered PDFs, social posts, and group chats.

Long term, Rate My Dorm should become a trusted, student-powered housing layer for every campus:

- verified dorm and room-type directories
- room-specific reviews instead of generic building ratings
- school email verification for residents
- moderation and evidence workflows for new dorms and room types
- photos, floor plan references, amenities, and practical move-in details
- searchable housing data for universities beyond the first seeded school

## Current State

This repository currently contains a client-side React prototype.

The app is NYU-first. It loads New York University residence hall data from public NYU housing sources, then lets users search for other universities, add missing schools, add missing dorms, suggest room types, and leave room-type-specific reviews.

What works today:

- NYU residence hall directory seeded in the app
- NYU Law housing entries for graduate/law housing context
- global university search through the public universities directory API
- manual school submission for missing universities
- manual dorm submission with verification evidence fields
- room-type inventories per dorm
- room-type-specific reviews and review filtering
- ratings for rooms, bathrooms, cleanliness, quiet, social life, location, amenities, value, and safety
- pros, cons, tags, helpful votes, flags, and would-live-again percentages
- pending verification states for community-added schools, dorms, and room types
- LocalStorage persistence for user-submitted schools, dorms, reviews, room-type suggestions, and helpful votes

What is still prototype-only:

- no backend database yet
- no user accounts or authentication
- no school email verification
- no admin moderation queue
- no duplicate detection beyond basic client-side checks
- no image uploads
- no abuse prevention
- no permanent review history outside the browser

## Tech Stack

- React
- Vite
- Lucide React icons
- CSS
- Browser LocalStorage

## Data Sources

- NYU Residence Halls: https://www.nyu.edu/students/student-information-and-resources/housing-and-dining/on-campus-living/residence-halls.html
- NYU Residence Hall Floor Plans: https://housing.nyu.edu/residencehalls
- NYU Law Housing: https://www.law.nyu.edu/housing/on-campus/residence-halls
- Universities search API: http://universities.hipolabs.com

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

## Product Direction

The next big step is turning the prototype into a real platform. That means adding a backend, persistent data, resident verification, moderation, and a safer contribution workflow so community-submitted housing information can become trustworthy over time.

The core product bet is simple: students do not just need to know which dorm exists. They need to know what living there is actually like.
