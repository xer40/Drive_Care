/**
 * Defines every page URL (client-side routing), which pages need a login, and the free-AI/Pro status
 *   shared by every page.
 *
 * **Module name:** client/App  
 * **Programmer(s):** Sopnel Saha, Kevin Aguilar, Daniel Ray, Angel Saavedra, Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-09-02 (last updated 2026-12-07)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `App()`: no props; returns `<SubscriptionProvider>` around the `<Routes>` table: `/`, `/login`,
 *   `/register` (wrapped in RedirectIfLoggedIn) and `/home`, `/maintenance`, `/community`, `/pricing`,
 *   `/profile` (wrapped in RequireAuth and Layout).
 *
 * **Important data structures:**
 *
 * React Router route table.
 *
 * **Algorithm / design choice:**
 *
 * Wrapper components (Decorator pattern) add login checks and the shared page frame around each page,
 *   instead of repeating that logic inside every page.
 *
 * @module client/App
 * @author Sopnel Saha, Kevin Aguilar, Daniel Ray, Angel Saavedra, Shafayat Ahmed Khan Chowdhury
 * @since 2026-09-02 (last updated 2026-12-07)
 */
import { Routes, Route } from 'react-router-dom'
import Login from './Login.jsx'
import Register from './Register.jsx'
import Maintenance from './maint&diag.jsx'
import Homepage from './Homepage.jsx'
import Community from './Pages/community.jsx'
import Pricing from './Pages/Pricing.jsx'
import Layout from './Components/Layout.jsx'
import RequireAuth from './RequireAuth.jsx'
import RedirectIfLoggedIn from './RedirectIfLoggedIn.jsx'
import Profile from './profile.jsx'
import SubscriptionProvider from './SubscriptionProvider.jsx'

function App() {
  return (
    <SubscriptionProvider>
      <Routes>
        <Route path="/" element={<RedirectIfLoggedIn><Login /></RedirectIfLoggedIn>} />
        <Route path="/login" element={<RedirectIfLoggedIn><Login /></RedirectIfLoggedIn>} />
        <Route path="/register" element={<RedirectIfLoggedIn><Register /></RedirectIfLoggedIn>} />

        <Route
          path="/home"
          element={
            <RequireAuth>
              <Layout>
                <Homepage />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/maintenance"
          element={
            <RequireAuth>
              <Layout>
                <Maintenance />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/community"
          element={
            <RequireAuth>
              <Layout>
                <Community />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/pricing"
          element={
            <RequireAuth>
              <Layout>
                <Pricing />
              </Layout>
            </RequireAuth>
          }
        />

        <Route
          path="/profile"
          element={
            <RequireAuth>
              <Layout>
                <Profile />
              </Layout>
            </RequireAuth>
          }
        />
      </Routes>
    </SubscriptionProvider>
  )
}

export default App
