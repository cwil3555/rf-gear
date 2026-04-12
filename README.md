# Running From Gear

Running From Gear is a mobile-first band operations tool built with Next.js 14, Supabase, and Tailwind CSS.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- Supabase (`@supabase/supabase-js`)

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Configure environment variables in `.env.local`:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

3. Run database schema in Supabase SQL editor:

   - Execute `supabase/schema.sql`

4. Start development server:

   ```bash
   npm run dev
   ```

## Features

- Supabase Auth (email/password) with member profile onboarding (display name + unique member color)
- Gear inventory grouped by categories with inline add/edit/delete and holder assignment
- Gig Check board with 4-state status cycle (Missing -> Not Needed -> Found -> Loaded) and realtime sync
- Songs manager with markdown chord charts
- Setlists per gig with drag-and-drop ordering
- Activity feed with filters by member/entity and dashboard summary
- Dark, responsive, mobile-first UI with bottom tab navigation
