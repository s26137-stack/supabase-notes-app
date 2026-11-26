# Supabase Notes App

A small, static notes app with Supabase email/password authentication. Users can create, read, edit, and delete their own notes. PostgreSQL row-level security (RLS) enforces ownership in the database.

## What is included

- `index.html`, `styles.css`, and `app.js`: accessible, responsive frontend
- `supabase-config.js`: public Supabase URL and publishable/anon key placeholders
- `supabase/schema.sql`: notes table, updated-at trigger, grants, and per-user RLS policies
- Email/password registration, login, and logout
- CRUD notes with title and body

## 1. Configure Supabase

1. In your Supabase project, open **Project Settings → API**.
2. Copy the **Project URL** and the **publishable key** (or legacy `anon` key).
3. Replace the placeholders in `supabase-config.js`:

   ```js
   window.SUPABASE_CONFIG = {
     url: "https://YOUR-PROJECT.supabase.co",
     anonKey: "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
   };
   ```

   The publishable/anon key is intended for browser apps. Never put a `service_role` or secret key in this app or repository. Database access is protected by RLS, not by hiding the publishable key.

4. Open **SQL Editor** in Supabase, paste the contents of [`supabase/schema.sql`](./supabase/schema.sql), and run it.
5. In **Authentication → URL Configuration**, set the Site URL to your GitHub Pages URL and add these Redirect URLs:
   - `http://localhost:5500/**`
   - `http://127.0.0.1:5500/**`
   - `https://s26137-stack.github.io/supabase-notes-app/**`

### Email confirmation

The app supports either setting. If email confirmation is on, register with inboxes you can access and confirm each test account. To test with dummy addresses that cannot receive email, disable confirmation only in a disposable test project; keep it enabled for a real deployment.

## 2. Run locally

Serve this folder over HTTP; opening `index.html` directly as a `file://` URL may not work with Supabase auth.

- Use the VS Code **Live Server** extension, or
- With Node.js installed, run `npx http-server . -p 5500`

Then open `http://localhost:5500`.

## 3. Publish with GitHub Pages

1. Push the configured app to the `main` branch.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/(root)`, then save.
4. The site URL is `https://s26137-stack.github.io/supabase-notes-app/`.

After changing `supabase-config.js`, update the `v=` query on its script tag in `index.html` to a new unique value, then commit and push both files so browsers do not keep an older cached config. The URL and publishable/anon key are public frontend values; RLS policies must remain enabled.

## 4. Test with two separate browser sessions

Use a regular browser window for one account and a private/incognito window for the other. These have separate browser storage.

1. Register a first test user (for example, Alice) and create a note named `Alice private note`.
2. In the other browser session, register a second test user (for example, Bob).
3. Confirm Bob cannot see Alice's note; create a note named `Bob private note`.
4. Return to Alice's session. Confirm Alice sees only Alice's note, edit it, then delete it.
5. Confirm Bob's session still contains only Bob's note.

The app deliberately does not send a user ID filter to the browser query. Supabase RLS uses the authenticated user ID for every select, insert, update, and delete.

## Security notes

- Do not add a Supabase `service_role` key to client-side code.
- The `notes` table enables RLS and has separate policies for select, insert, update, and delete.
- Registration and note data are sent directly from the browser to the configured Supabase project.
- This repository is a public demo. Use test data and review Supabase project settings before using it for real personal notes.
