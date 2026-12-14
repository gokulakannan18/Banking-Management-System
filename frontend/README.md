# Banking Management System – Frontend

React + Vite frontend for the authentication and role-based access features in the supplied backend.

## Backend integration verified from the supplied ZIP

The frontend calls these existing routes:

- `POST /api/auth/register` – `{ name, email, password }`
- `POST /api/auth/login` – `{ email, password }`
- `GET /api/auth/profile` – Bearer JWT required
- `GET /api/auth/customer-dashboard` – customer role required
- `GET /api/auth/staff-dashboard` – bank_staff role required
- `GET /api/auth/admin-dashboard` – admin role required

The backend registration controller always creates `role: "customer"`. The UI therefore does not expose a role selector. Bank Staff and Admin users must be provisioned through a trusted backend/admin process.

## Run locally

1. Keep this `frontend` folder beside the existing `backend` folder in the repository.
2. Install Node.js (LTS).
3. Open a terminal in this folder and run:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env` and set the backend URL if it is not `http://localhost:5000`:

   ```env
   VITE_API_BASE_URL=http://localhost:5000
   ```

5. Start the frontend:

   ```bash
   npm run dev
   ```

6. Open the local URL printed by Vite, normally `http://localhost:5173`.

## Backend must be running

Start the backend in a separate terminal using its own instructions (`npm install`, configure its `.env`, then `npm run dev`). The backend requires a valid MongoDB connection and `JWT_SECRET`.

## Important integration notes

- The frontend sends JWTs in `Authorization: Bearer <token>`, matching the supplied middleware.
- The backend returns a token and user object from login/registration.
- This frontend stores the returned token in `localStorage` because the supplied API currently returns a bearer token in JSON. For a production banking system, prefer secure, HttpOnly, SameSite cookies and appropriate CSRF protections.
- Do not put MongoDB credentials, JWT secrets, or other private keys in frontend environment variables.
- The role dashboard endpoints currently return only a welcome message. The dashboard UI intentionally shows authentication/role status and does not invent account balances or transactions.
- The supplied backend ZIP contains no account, transfer, deposit, withdrawal, or transaction APIs yet. Those screens should be integrated when those backend features are implemented.
