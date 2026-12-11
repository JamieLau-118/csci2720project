# HK Sports Explorer — CSCI 2720 Course Project

**Group:** Group 32  
**Group Members:**
- 32 LAU Yiu Yeung Jamie (`1155233901`)
- 32 RIDWAN Arib (`1155229420`)
- 32 WICKLINE Gabriel John Niswonger (`1155284084`)

---

## Academic Honesty Declaration

> **[ACTION REQUIRED BEFORE SUBMISSION]**  
> Please confirm that all group members have carefully read the CUHK Policy on Honesty in Academic Work (https://www.cuhk.edu.hk/policy/academichonesty/) and insert the official required CUHK Academic Honesty Declaration here.

---

## 1. System Requirements

- **Node.js:** v18.17.0 (or compatible Node >= 18.17.0)
- **MongoDB Server:** 8.0.13 (running locally on `127.0.0.1:27017`)
- **Browser:** Recent Google Chrome
- No paid APIs or external software outside the grading environment are required.

---

## 2. Setup & Launch Instructions (For TA Grading)

Run the following commands from the extracted project root folder:

### Step 1 — Install Dependencies
```bash
npm install
```

### Step 2 — Ensure Local MongoDB Is Running
Confirm MongoDB Server is running locally on:
```text
mongodb://127.0.0.1:27017
```

### Step 3 — Configure `.env`
Copy `.env.example` to `.env`:
- **Windows PowerShell:** `Copy-Item .env.example .env`
- **macOS / Linux:** `cp .env.example .env`

Open `.env` and verify the local settings:
- `MONGODB_URI=mongodb://127.0.0.1:27017/hk_sports_events`
- `JWT_SECRET` (any random string of 32+ characters)
- `SEED_ADMIN_USERNAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`
- `SEED_DEMO_USER_USERNAME`, `SEED_DEMO_USER_EMAIL`, `SEED_DEMO_USER_PASSWORD`
- `EMAIL_MODE=console` *(prints 6-digit signup verification codes to the backend terminal so signup can be tested locally without an SMTP server; set `EMAIL_MODE=smtp` with `SMTP_*` variables to send real emails)*

### Step 4 — Import the Dataset & Seed Accounts
The official LCSD/CSDI dataset is already downloaded and preprocessed under `data/processed/` (10 official Sports Centres across 10 districts, 737 events). Import it into MongoDB and create the seeded accounts:
```bash
npm run data:import
npm run seed
```
*(Optional: to re-download and re-preprocess from DATA.GOV.HK first, run `npm run data:download` and `npm run data:preprocess` before `npm run data:import`.)*

### Step 5 — Build and Start the Server

**Recommended (Single-Server Production Mode):**
```bash
npm run build
npm start
```
Open Google Chrome and go to: **`http://localhost:4000`**

**Alternative (Development Mode with Vite Hot Reload):**
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000`

---

## 3. Testing Accounts & Verification

- **Admin Account:** Uses `SEED_ADMIN_USERNAME` and `SEED_ADMIN_PASSWORD` from `.env` (default example username: `admin`).
- **Standard User Account:** Uses `SEED_DEMO_USER_USERNAME` and `SEED_DEMO_USER_PASSWORD` from `.env` (default example username: `demo_user`).
- **New User Signup (Email Verification):** Click **Create an account** on `/login`, submit the signup form, read the 6-digit code printed in the backend terminal (`EMAIL_MODE=console`), and submit it on `/verify-email`.
- **Automated Tests (Optional):** Run `npm test` (uses an isolated test database `hk_sports_events_test` so your main database is untouched).

---

## 4. Basic Features Implemented

- **Single Page Application (SPA):** Client-side navigation with React Router v6, browser history support, and Express SPA fallback so refreshing nested URLs works cleanly.
- **Official Dataset & MongoDB Caching:** Uses the official LCSD Community Recreation & Sports Programmes JSON feed and CSDI Sports Centres GeoJSON (matched via `EN_VENUE` ↔ `NameEN`), constructs factual descriptions when `EN_NOTES` is empty, defaults presenter to *Leisure and Cultural Services Department*, caches 10 venues (737 events) in MongoDB, and displays the dataset's **Last Updated** timestamp (updated on import and on every admin edit).
- **Non-User Actions:** Login as user or admin with username and password (plus new user signup).
- **User Actions:**
  1. **Locations Table (`/locations`):** Lists all 10 venues as links to single views; sortable ascending/descending by **Location Name**, **Distance (km)**, and **Number of Events**.
  2. **Interactive Map (`/map` & inline on `/locations`):** Leaflet + OpenStreetMap map displaying all venues with popup links to each single location.
  3. **Dynamic Filtering:** Filter by **keywords** (debounced), **district/area**, and **Haversine distance (within x km)** using on-demand browser geolocation (with explicit permission-denied handling), updating both table and map without page refresh.
  4. **Single Location View (`/locations/:id`):** Dedicated venue map, official location details, hosted programmes, and shared user comments where authenticated users can post new comments.
  5. **Favourites (`/favourites`):** Add/remove favourite venues persisted in MongoDB (deduplicated) and synced across views.
  6. **Account Controls:** Current username displayed in the top-right corner with role badge and **Log out** button.
- **Admin Actions:**
  1. **Event CRUD (`/admin/events`):** Search, filter by venue, paginate, create, view, edit, and delete stored events with validation and delete confirmation (automatically updates the displayed Last Updated timestamp).
  2. **User CRUD (`/admin/users`):** Search, paginate, create users, edit usernames, reset passwords securely, toggle verification status, and delete standard users (protects the currently logged-in admin account).
  3. **Admin Logout:** Clears the `HttpOnly` session cookie and redirects to `/login`.

---

## 5. Extra Features Implemented

1. **Email Confirmation Code Verification on Signup:** Generates a cryptographically secure 6-digit OTP (`crypto.randomInt`), stores only its HMAC-SHA256 hash in MongoDB, enforces expiration (10 min), max attempts (5), resend cooldown (60 s), one-time use, wrong-email signup restart, and supports both `EMAIL_MODE=console` and Nodemailer SMTP.
2. **Dark / Light / System Theme Switcher:** Matches OS theme by default (`prefers-color-scheme`), supports manual switching in the top-right bar, and persists the choice in `localStorage`.
3. **Responsive & Accessible Layout:** Adapts across desktop, tablet, and mobile screens with semantic HTML landmarks, skip-to-content link, visible keyboard focus indicators, ARIA labels, and icon+text badges.
4. **Event Likes:** Facebook-style like/unlike buttons with live counts across event views, enforced to at most one active like per user per event via a unique MongoDB compound index.
5. **Random Event Picker ("I'm Feeling Lucky" — `/lucky`):** Samples a random valid stored event from MongoDB and links directly to its Sports Centre page.
6. **Event Recommendation Questionnaire (`/recommendations`):** Collects optional user preferences (activity type, district, age, fee budget, weekday/weekend schedule) and scores stored LCSD events deterministically with clear per-event match reasons.

---

## 6. Data Attribution

- Recreation & sports programmes and Sports Centres spatial data: **Leisure and Cultural Services Department (LCSD)** and **CSDI Portal** via **DATA.GOV.HK**.
- Map tiles: **OpenStreetMap contributors** (rendered via **Leaflet**).
