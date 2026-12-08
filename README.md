# Drive_Care

A full-stack web app for tracking your car's maintenance and getting help with car problems from an AI diagnostic assistant. Users add their cars, log services (by hand or by scanning a mechanic's invoice), see what they spend, ask the AI about symptoms, and swap tips with other owners in a community feed.

## Features

- **Accounts:** sign up, log in and log out. Passwords are hashed with bcrypt and never stored in plain text. The profile page changes your display name, email and password (after re-entering the current one).
- **Logins with tokens:** signing up or logging in returns a JSON Web Token (JWT) that is valid for 1 hour, so new users are logged in straight away.
- **Garage:** add vehicles, then edit, delete, add a photo to or make primary any of them from its ••• menu, and see each car's mileage, last service and spending on the homepage. The primary car is shown first on the homepage and picked first on the maintenance page.
- **Maintenance tracking:** log, edit and delete services. Each record is sorted into a category (Brakes, Tires, Oil & Fluids, ...) for the costs chart and the stats.
- **AI invoice scanner:** upload a PDF or photo of a mechanic's invoice; the AI reads it and fills in one record per service, with tax and shop fees shared out by cost. You review everything before it's saved.
- **AI diagnostic assistant:** diagnoses car problems with Google Gemini. It matches the symptoms against known problems for that year, make and model, uses the user's service history to rule out parts that were recently fixed, and flags overdue maintenance. It can look things up in the database while it works (older records, reminders, past conversations, community posts). Past conversations can be reopened from the chat history sidebar.
- **Free AI limit and DriveCare Pro:** free users get 3 AI prompts a day (10 a week). DriveCare Pro ($3.99/month) removes the limit. Payment is simulated for the demo.
- **Community:** posts with photos, likes, comments, topics, trending posts and a My Posts filter. Photos are cropped to 16:9 when you add them, so the feed stays even.
- **Global search:** the top bar searches your vehicles, maintenance records, community posts and pages, with autocomplete.
- **Protected pages and routes:** every page except login and sign-up needs you to be logged in, and every API route except sign-up and login needs a token. Users can only change their own data.

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React 19, Vite, React Router |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL on Supabase (via `pg`) |
| Login and security | bcrypt, jsonwebtoken |
| AI | Google Gen AI SDK (Gemini) |
| Photos | Cloudinary (signed uploads straight from the browser) |
| Tests | Node's built-in test runner (server), Vitest and Testing Library (client) |

## Project structure

```
Drive_Care/
├── client/                     # React frontend (Vite)
│   ├── src/
│   │   ├── App.jsx                 # Picks which page to show for each URL
│   │   ├── main.jsx                # Starts the app and sets up the router
│   │   ├── auth.js                 # Login token helpers and authFetch for calling protected API routes
│   │   ├── RequireAuth.jsx         # Wraps a page so only logged-in users can open it
│   │   ├── RedirectIfLoggedIn.jsx  # Sends logged-in users from the login and sign-up pages to /home
│   │   ├── AuthLayout.jsx          # Shared layout for the login and sign-up pages
│   │   ├── Login.jsx, Register.jsx # Login (/ and /login) and sign-up (/register)
│   │   ├── Homepage.jsx            # Dashboard (/home)
│   │   ├── maint&diag.jsx          # Maintenance and diagnostics (/maintenance), including the invoice scanner
│   │   ├── DiagnosticsChat.jsx     # AI chat and chat history, used on /maintenance
│   │   ├── Markdown.jsx            # Formats the AI's replies (headings, bold, lists)
│   │   ├── profile.jsx             # Profile and account settings (/profile)
│   │   ├── cloudinary.js           # Photo uploads and resized photo links
│   │   ├── VehiclePhoto.jsx        # A car's photo, and the button to change it
│   │   ├── SubscriptionProvider.jsx, subscriptionContext.js  # Free AI limit and Pro status for every page
│   │   ├── Pages/                  # community.jsx (/community), Pricing.jsx (/pricing)
│   │   ├── Components/             # Layout, Topbar (with global search), navbar, UpgradeModal, PhotoCropper
│   │   ├── Styles/                 # Stylesheets for the shared components and pages
│   │   └── assets/                 # Images
│   └── test/                   # Client tests (Vitest): login handler and community page
├── server/                     # Express backend
│   ├── index.js                # App setup, mounts the route files
│   ├── db.js                   # Database connection pool
│   ├── schema.sql              # Creates every table in an empty database
│   ├── helpers.js              # Validation helpers and the error handler
│   ├── gemini.js               # Shared Gemini client, with retries on busy errors
│   ├── aiTools.js              # Read-only database lookups the AI assistant can run
│   ├── serviceReportScan.js    # Reads a mechanic's invoice with Gemini and checks the result
│   ├── maintenanceCategories.js # Sorts services into categories
│   ├── cloudinary.js           # Signs photo uploads
│   ├── subscriptionStore.js    # Free AI limits and Pro status (saved in server/data/subscriptions.json)
│   ├── middleware/auth.js      # JWT check (requireAuth)
│   ├── routes/                 # auth (+ authHandlers), users, vehicles, maintenance, reminders, posts, ai, subscription
│   └── tests/                  # Server tests (node --test): validation helpers and categories
└── .github/workflows/          # GitHub Actions CI
```

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20 or newer
- A PostgreSQL database (local or hosted, such as Neon or Supabase)
- A [Google Gemini API key](https://aistudio.google.com/apikey)

### 1. Clone the repository

```bash
git clone https://github.com/xer40/Drive_Care.git
cd Drive_Care
```

### 2. Set up the database

The server expects these tables: `users`, `vehicles`, `maintenance_records`, `reminders`, `posts`, `comments`, `post_likes`, `ai_conversations` and `ai_messages`. Child rows are removed by `ON DELETE CASCADE` foreign keys, and `updated_at` columns are maintained by database triggers.

If you are using the team's shared database, the tables already exist and there is nothing to do here.

To create them in a new, empty database, run [`server/schema.sql`](server/schema.sql) against it. With `psql` installed:

```bash
psql "postgresql://user:password@host:5432/dbname" -f server/schema.sql
```

Or paste the file's contents into your database host's SQL editor. Only run it on an empty database: where the tables already exist, every statement fails with "already exists". See [Database](#database) for what it creates.

### 3. Set up the backend

```bash
cd server
npm install
```

Create a file named `server/.env`:

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname
GEMINI_API_KEY=your-gemini-api-key
JWT_SECRET=a-long-random-string
PORT=5001

# Cloudinary, for vehicle photos (Settings → API Keys in the Cloudinary console).
# Keep the secret here only, never in client/.env
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Which Gemini model the chatbot uses. The code falls back to gemini-2.5-flash,
# which Google no longer offers to new API keys, so set this to a current model
GEMINI_MODEL=gemini-3.5-flash-lite
```

To generate a strong `JWT_SECRET`, run:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

Start the server:

```bash
npm run dev     # restarts automatically when you edit files (nodemon)
# or
npm start
```

The API runs at `http://localhost:5001`. To check that it can reach the database, open `http://localhost:5001/api/test-db`.

### 4. Set up the frontend

In a second terminal:

```bash
cd client
npm install
```

If your backend isn't at `http://localhost:5001`, create `client/.env`:

```env
VITE_BACKEND_LINK=http://localhost:5001
```

Start the app:

```bash
npm run dev
```

Open the address Vite prints (usually `http://localhost:5173`).

### 5. Run the tests

```bash
cd server && npm test
cd client && npm test     # Vitest
```

The server tests cover the validation helpers, the error messages users see and the maintenance categories. The client tests cover the login handler and the community page (posting, photos, editing and who can see which options). Neither needs the database or a Gemini key.

## Pages

| Path | Page |
|---|---|
| `/` and `/login` | Log in |
| `/register` | Create an account (linked from the login page) |
| `/home` | Dashboard: your vehicles, stats, recent maintenance, trending community posts, and a quick question box for the AI |
| `/maintenance` | Maintenance and diagnostics: vehicle overview, stats, maintenance records, add/edit record (with the invoice scanner), costs chart and the AI diagnostics chat |
| `/community` | Community feed: post with an optional photo and tagged car, filter by topic, trending posts, My Posts, likes and comments |
| `/pricing` | Free plan and DriveCare Pro, with your AI prompts left today and this week |
| `/profile` | Display name, email, password, and your AI plan |

Logging in and creating an account both save the token in the browser's `localStorage` under the key `token`, then take you to `/home`. Creating an account logs you in, so there is no need to log in again.

Every page except login and sign-up is logged-in only. Opening one without a token, or with one that has expired, sends you to the login page with "Please log in to continue." Opening the login or sign-up page while logged in sends you to `/home`. To make a new page logged-in only, wrap it in `RequireAuth` in [`App.jsx`](client/src/App.jsx):

```jsx
<Route path="/garage" element={<RequireAuth><Layout><Garage /></Layout></RequireAuth>} />
```

This check only decides what the browser shows. The server still verifies the token on every protected request.

The login and sign-up pages share one layout, [`AuthLayout.jsx`](client/src/AuthLayout.jsx): a photo with the DriveCare headline fills the left 2/3 of the screen, and the form sits in a card on the right. Below 900px wide the photo is hidden and the form fills the screen. Sign-up checks the email format and rejects passwords with spaces or that match the username or email.

On `/maintenance`:

- **Vehicle picker:** lists your vehicles. Picking a car switches the overview, records, stats, costs and the AI chat to that car.
- **Add Record:** fill in a service by hand, or use **Scan a service report**: upload a PDF or photo (JPG, PNG, WEBP or HEIC, up to 10 MB) of a mechanic's invoice. The AI fills in a list with one row per service. Anything it couldn't read is left empty; fix or remove rows, then save them all at once.
- **AI diagnostics chat:** opens from the "Diagnose Issue" tab, the Quick Diagnostics card or the homepage question box. Follow-up questions continue the same conversation, past conversations can be reopened from the history sidebar, and under each answer the chat shows what the AI checked, such as "Checked your maintenance records". Free users get 3 prompts a day (10 a week); after that the upgrade window opens.

On `/community`, choosing a photo opens a crop window with a 16:9 frame: drag (or use the arrow keys) and zoom to pick the part to keep. Only that part is uploaded. Older photos are cropped to 16:9 when shown.

## Database

PostgreSQL 17. [`server/schema.sql`](server/schema.sql) is the full definition and matches the live database.

| Table | Holds | Belongs to |
|---|---|---|
| `users` | Accounts: `username`, `email`, `password_hash`, `avatar_url`, `display_name`, `primary_vehicle_id` (the car shown first) | |
| `vehicles` | A user's cars: `make`, `model`, `year`, `vin`, `current_mileage`, `photo` (Cloudinary link) | `users` |
| `maintenance_records` | Services done: `service_type`, `service_date`, `mileage`, `cost`, `service_location` (where it was done) | `vehicles` |
| `reminders` | Services coming up: `service_type`, `due_date`, `due_mileage`, `is_done` | `vehicles` |
| `posts` | Community posts: `topic` (e.g. Brakes, used to filter the feed), `body`, `image_url`, optional tagged vehicle | `users` |
| `comments` | Comments on posts | `posts`, `users` |
| `post_likes` | One row per user per liked post | `posts`, `users` |
| `ai_conversations` | Chatbot conversations: `title`, optional vehicle | `users` |
| `ai_messages` | Each question and answer: `role` (`user` or `assistant`), `content` | `ai_conversations` |

Rules the database enforces:

- **Unique values:** usernames, emails and VINs can't be repeated.
- **Ranges:** `year` is between 1900 and 2100; mileage and cost can't be negative.
- **Reminders:** each needs a `due_date` or a `due_mileage`.
- **Likes:** a user can like a post only once.
- **Deleting a user** removes their vehicles, records, reminders, posts, comments, likes and conversations.
- **Deleting a vehicle** removes its maintenance records and reminders. Posts and conversations that tagged it are kept and lose the tag, and if it was your primary car, the newest one counts as primary again.
- **`updated_at`** is set by a trigger on every update, so the server never sets it. `reminders`, `post_likes` and `ai_messages` have no `updated_at`.
- **IDs** are assigned by the database and can't be set by hand.

Free AI prompt counts and Pro status are not in the database: [`subscriptionStore.js`](server/subscriptionStore.js) keeps them in `server/data/subscriptions.json`, which is created on first use and is not committed.

Row level security is switched on for every table with no policies. That blocks access through the database host's public API; the server is unaffected because it connects as the table owner.

The constraint names in `schema.sql` matter: `server/helpers.js` maps them to the error messages users see (for example `users_username_key` becomes "This username is already taken."). If you rename or add a constraint, update `CONSTRAINT_MESSAGES` there too.

If you change a table, update `schema.sql` in the same commit so the file keeps matching the database.

## API reference

All request and response bodies are JSON. Successful responses look like `{ "success": true, ... }` and errors like `{ "success": false, "message": "..." }`.

Every route except `/api/register`, `/api/login` and `/api/test-db` needs the token returned by `/api/register` or `/api/login`:

```
Authorization: Bearer <token>
```

Common statuses: `400` invalid or missing input, `401` no token or an invalid/expired one, `404` not found (also used for records that belong to someone else), `409` duplicate username, email or VIN.

Updates use `PATCH` and only change the fields you send. Dates are `YYYY-MM-DD`.

From the frontend, call protected routes with `authFetch` from [`auth.js`](client/src/auth.js). It adds the token and the JSON headers, returns the parsed response, and throws an `Error` with the server's message if the request fails. If the token is missing or expired (401), it logs the user out and sends them to the login page.

```js
import { authFetch } from './auth.js'

const { vehicles } = await authFetch('/api/vehicles')

const { vehicle } = await authFetch('/api/vehicles', {
  method: 'POST',
  body: { make: 'Honda', model: 'Civic', year: 2016 },
})
```

### Accounts

| Method | Path | Body | Notes |
|---|---|---|---|
| `POST` | `/api/register` | `username`, `email`, `password` | Creates an account. `email` must be a valid address and `password` at least 8 characters. Returns `token` (valid 1 hour) and `user`, same as login |
| `POST` | `/api/login` | `username`, `password` | Returns `token` (valid 1 hour) and `user` |
| `GET` | `/api/users/me` | | Your profile |
| `PATCH` | `/api/users/me` | `username`, `email`, `avatar_url`, `display_name` | `email` must be a valid address |
| `POST` | `/api/users/me/password/verify` | `current_password` | Checks your current password before the profile page lets you change it. `403` if it's wrong |
| `PUT` | `/api/users/me/password` | `current_password`, `new_password` | `new_password` must be at least 8 characters. `403` if `current_password` is wrong |
| `DELETE` | `/api/users/me` | `password` | Deletes your account and everything in it. Not used by a page yet |
| `GET` | `/api/users/:id` | | Public profile (no email) |

### Vehicles

| Method | Path | Body |
|---|---|---|
| `GET` | `/api/vehicles` | none. Returns your primary car first (`is_primary: true`), then newest first |
| `PUT` | `/api/vehicles/:id/primary` | none. Makes that car your primary one |
| `POST` | `/api/vehicles` | `make`, `model`, `year`, optional `vin`, `current_mileage`, `photo` |
| `POST` | `/api/vehicles/photo-upload` | none (returns a one-time signature for uploading a photo to Cloudinary) |
| `GET` | `/api/vehicles/:id` | |
| `PATCH` | `/api/vehicles/:id` | any of the fields above |
| `DELETE` | `/api/vehicles/:id` | |

**Vehicle photos** are stored on Cloudinary, and `photo` holds the link. The browser uploads the file straight to Cloudinary after getting a one-time signature from `POST /api/vehicles/photo-upload`, so only logged-in users can upload and the API secret never leaves the server. `photo` only accepts links to images in this app's Cloudinary account; send `null` to remove a photo. Uploads go into the `drivecare/vehicles` folder and are shrunk to at most 1600px. Post photos work the same way through `POST /api/posts/photo-upload`, go into `drivecare/posts`, and are saved as the post's `image_url`. On the frontend, use `uploadVehiclePhoto(file)` or `uploadPostPhoto(file)` from [`cloudinary.js`](client/src/cloudinary.js) and show photos with `<VehiclePhoto>` from [`VehiclePhoto.jsx`](client/src/VehiclePhoto.jsx), which asks Cloudinary for a copy resized to fit.

### Maintenance records

| Method | Path | Body |
|---|---|---|
| `GET` | `/api/vehicles/:vehicleId/maintenance` | |
| `GET` | `/api/vehicles/:vehicleId/maintenance/summary` | none. Optional `?period=year` (default), `month` or `all` |
| `POST` | `/api/vehicles/:vehicleId/maintenance` | `service_type`, `service_date`, optional `mileage`, `cost`, `service_location` |
| `POST` | `/api/vehicles/:vehicleId/maintenance/scan` | the file itself as the request body, with its `Content-Type` (PDF, JPEG, PNG, WEBP or HEIC, up to 10 MB). Saves nothing |
| `POST` | `/api/vehicles/:vehicleId/maintenance/batch` | `records`: 1 to 30 records shaped like the single `POST` above, saved all or nothing |
| `GET` | `/api/maintenance/:id` | |
| `PATCH` | `/api/maintenance/:id` | any of the fields above |
| `DELETE` | `/api/maintenance/:id` | |

Every record these routes return also has a `category` and `category_icon`, worked out from `service_type` by [`maintenanceCategories.js`](server/maintenanceCategories.js): Brakes 🛑, Tires 🛞, Oil & Fluids 🛢️, Filters 🌬️, Engine ⚙️, Electrical 🔋 or Other 🔧. For example "Front brake pads" is Brakes and "Oil change and filter" is Oil & Fluids. To change how services are grouped, edit the keyword lists in that file.

`GET /api/vehicles/:vehicleId/maintenance/summary` returns the numbers for the maintenance page's stat cards and costs chart:

```json
{
  "period": "year",
  "total_records": 5,
  "records_in_period": 3,
  "total_spent": 642.5,
  "total_spent_all_time": 812.5,
  "last_service": { "service_type": "Oil Change", "service_date": "2026-09-15", "mileage": 42000, "category": "Oil & Fluids", "...": "..." },
  "upcoming_services": 3,
  "overdue_services": 1,
  "cost_by_category": [
    { "category": "Brakes", "icon": "🛑", "total": 350, "percent": 54 },
    { "category": "Tires", "icon": "🛞", "total": 120, "percent": 19 }
  ]
}
```

`total_spent`, `records_in_period` and `cost_by_category` cover the chosen period (this calendar year, this calendar month, or all time). `cost_by_category` always lists every category in the same order, with `0` for unused ones. `last_service` is `null` when there are no records. `upcoming_services` and `overdue_services` count the vehicle's open reminders.

**Scanning an invoice.** `POST .../maintenance/scan` sends the file to Gemini, which must answer in a fixed JSON shape. The answer is still checked like user input: a date in the future, an impossible mileage or a negative cost becomes `null` for the user to fill in, and a file with no services returns `422`. Tax, shop supplies and discounts that aren't tied to one service are shared out across the services in proportion to their cost, so the records add up to what was paid. It returns a draft to review:

```json
{
  "service_date": "2026-11-01",
  "mileage": 50000,
  "service_location": "Valvoline",
  "services": [
    { "service_type": "Oil change", "cost": 55, "category": "Oil & Fluids", "category_icon": "🛢️" },
    { "service_type": "Front brake pads", "cost": 165, "category": "Brakes", "category_icon": "🛑" }
  ],
  "fees_and_tax": 20
}
```

The page then saves the reviewed services with `POST .../maintenance/batch`, one record each, in a single database transaction.

Logging or editing a record with a `mileage` higher than the vehicle's `current_mileage` raises the vehicle's `current_mileage` to match. It is never lowered, so older records and deletions don't wind it back.

### Reminders

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/api/reminders` | | All your vehicles. Optional `?done=true` or `?done=false` |
| `GET` | `/api/vehicles/:vehicleId/reminders` | | |
| `POST` | `/api/vehicles/:vehicleId/reminders` | `service_type`, plus `due_date` and/or `due_mileage` | |
| `PATCH` | `/api/reminders/:id` | `service_type`, `due_date`, `due_mileage`, `is_done` | |
| `DELETE` | `/api/reminders/:id` | | |

### Posts, comments and likes

Any logged-in user can read posts and comments. Only the author can edit or delete them.

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/api/posts` | | Newest first, or most liked and commented with `?sort=trending`. Optional `?topic=` (ignores capitals), `?user_id=`, `?limit=` (max 100), `?offset=` |
| `GET` | `/api/posts/topics` | | Topics in use with their `post_count`, most popular first |
| `POST` | `/api/posts/photo-upload` | | Returns a one-time signature for uploading a post photo to Cloudinary |
| `POST` | `/api/posts` | `topic`, optional `body`, `image_url`, `vehicle_id` | `vehicle_id` must be one of your vehicles. `image_url` must be a photo uploaded through DriveCare |
| `GET` | `/api/posts/:id` | | |
| `PATCH` | `/api/posts/:id` | any of the fields above | |
| `DELETE` | `/api/posts/:id` | | |
| `PUT` | `/api/posts/:postId/like` | | Returns `like_count` |
| `DELETE` | `/api/posts/:postId/like` | | Returns `like_count` |
| `GET` | `/api/posts/:postId/comments` | | Oldest first |
| `POST` | `/api/posts/:postId/comments` | `body` | |
| `PATCH` | `/api/comments/:id` | `body` | |
| `DELETE` | `/api/comments/:id` | | |

Posts include `username`, `avatar_url`, `vehicle_make`, `vehicle_model`, `vehicle_year`, `like_count`, `comment_count` and `liked_by_me`.

### AI chatbot

| Method | Path | Body | Notes |
|---|---|---|---|
| `POST` | `/api/chat` | `message`, optional `conversation_id`, `vehicle_id` | Starts a new conversation if no `conversation_id` is sent |
| `GET` | `/api/conversations` | | Most recently used first |
| `POST` | `/api/conversations` | optional `vehicle_id`, `title` | Starts an empty conversation |
| `GET` | `/api/conversations/:id` | | The conversation and its `messages` |
| `PATCH` | `/api/conversations/:id` | `title`, `vehicle_id` | |
| `DELETE` | `/api/conversations/:id` | | |
| `POST` | `/api/conversations/:id/messages` | `content` | Asks a question in that conversation |

Both ways of asking return `reply`, the two saved `messages` (yours and the assistant's), the `conversation`, `tools_used` (the names of the database lookups the AI ran for that answer) and the updated `subscription`. A free user past 3 prompts today or 10 this week gets `402` with `code: "AI_LIMIT_REACHED"`; a prompt only counts once the answer is saved.

How the chatbot works ([`routes/ai.js`](server/routes/ai.js)):

- **What it's given up front:** the conversation's vehicle (or all of the user's vehicles if none is attached), its 20 newest maintenance records with how long and how many miles ago each was done, and open reminders marked `[OVERDUE]` when they're past their date or mileage. Plus the last 40 messages of the conversation.
- **How it's told to diagnose:** match the symptoms to known problems for that year, make and model; demote parts that were replaced recently (while allowing that a fresh repair can cause new problems); treat overdue or never-logged maintenance as more likely causes; then answer with *Most likely causes*, *Less likely, based on your records*, *What to check next*, *Urgency* and *Questions that would help*. Anything involving brakes, steering, tires, overheating or fuel smells gets a clear "is it safe to drive" answer.
- **Database lookups:** while answering, the AI can run the lookups in [`aiTools.js`](server/aiTools.js), up to 4 rounds per question:

  | Lookup | Finds |
  |---|---|
  | `list_my_vehicles` | The user's vehicles, with mileage, record count and last service date |
  | `get_maintenance_records` | A vehicle's records, optionally filtered by keyword (e.g. `brake`) |
  | `get_reminders` | Upcoming and overdue reminders |
  | `search_past_diagnoses` | The user's earlier conversations about a symptom, and the last answer they got |
  | `search_community_posts` | Community posts by other owners, matched by make, model or keyword |

  Every lookup is read-only and filtered by the logged-in user's id on the server. The AI picks a lookup and its arguments but never writes SQL, so it can't read another user's private data. Community posts are the exception by design: every logged-in user can already see them in the feed.
- **Reliability:** temperature is 0.4 so the same question gets a consistent diagnosis. Temporary Gemini errors (429, 500, 503, 504) are retried up to 3 times; if Gemini is still unavailable the API answers `503` with "The AI assistant is busy right now." An empty reply is retried once.

### Subscription (free AI limit and Pro)

| Method | Path | Body | Notes |
|---|---|---|---|
| `GET` | `/api/subscription` | | Your plan and prompts used and left, today and this week |
| `POST` | `/api/subscription/upgrade` | optional `card_number`, `cardholder_name` | Simulated payment: only the last 4 digits of the card are kept |
| `POST` | `/api/subscription/cancel` | | Back to the free plan |
| `POST` | `/api/subscription/reset-trial` | | Resets your free prompt counts. Used by the Pricing page's demo controls |

### `GET /api/test-db`

Checks the database connection and returns the database's current time.

## Security notes

- Passwords are hashed with bcrypt (10 salt rounds) before they're saved.
- All database queries are parameterized to prevent SQL injection.
- Email format and password length are checked on the server, not only in the browser, so the rules can't be skipped by calling the API directly.
- Routes take the user's identity from the verified token, never from the request body.
- The AI chatbot only reaches the database through fixed, read-only lookups scoped to the logged-in user (see [AI chatbot](#ai-chatbot)). The vehicle data in its instructions is marked as user-entered information, not instructions.
- Never commit `.env` files. They're already listed in `.gitignore`.

## Project status

Everything above works end to end, from the browser through the API to the database.

Not built yet:

- **Reminders have no page.** The reminder routes work and the AI reads open reminders, but reminders can only be added through the API.
- **Some finished routes aren't used by a page yet:** deleting your account, getting a single record or post, post topics, and starting, renaming or sending into a conversation by id (the chat uses `/api/chat`).
- **Unknown URLs show a blank page.**
- **No dark mode.** It was left out of this version so every redesigned page could be checked first.

Known gaps:

- **Pro is a demo:** payment is simulated, and the Pricing page's demo controls let anyone reset their own free prompt count.
- **Free AI limits and Pro status are kept in a file** (`server/data/subscriptions.json`), not the database, so they reset if the server's files are wiped, as on many hosts when redeploying.
- **No rate limiting on login.** The AI has per-user prompt limits, but one question can still take up to 5 Gemini calls when the AI runs lookups.
- **Tokens expire after 1 hour** with no way to refresh them, so users are logged out mid-session.
- **No password reset.**
