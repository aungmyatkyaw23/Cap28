# Cap28

A phone-friendly weekly work-hours tracker with Supabase authentication and account-synced shift data.

## Connect Supabase

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql). This creates the per-user tracker table and row-level security rules.
3. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the project's API settings.
4. In Supabase Authentication settings, enable email/password sign-in and set the site URL and allowed redirect URLs for this app's deployment.
5. Start the app with `npm run dev`.

The app uses Supabase Auth's email/password endpoints and stores a refreshable session in browser storage. Shift data is synced to `time_tracker_data`; row-level security scopes every row to its signed-in owner. The browser copy is also kept locally so the tracker remains usable if a sync request is temporarily unavailable.

## Development

```sh
npm install
npm run dev
```
