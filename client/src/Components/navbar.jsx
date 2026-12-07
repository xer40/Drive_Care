/**
 * Sidebar navigation with links to Home, Maintenance, Community and Pricing, plus Log out.
 *
 * **Module name:** client/Components/navbar  
 * **Programmer(s):** Angel Saavedra, Kevin Aguilar, Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-10-12 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Navbar()`: returns the sidebar.
 * - `handleLogout()`: clears the token and goes to `/login`.
 *
 * @module client/Components/navbar
 * @author Angel Saavedra, Kevin Aguilar, Shafayat Ahmed Khan Chowdhury
 * @since 2026-10-12 (last updated 2026-12-02)
 */
import { useNavigate } from "react-router-dom"
import { isLoggedIn, logout } from "../auth.js"
import { useSubscription } from "../subscriptionContext.js"

import "../Styles/navbar.css"

function Navbar() {
  const navigate = useNavigate()
  const { subscription } = useSubscription()

  const handleLogout = () => {
    logout()
    navigate("/login")
  }

  const unlockStateClass = subscription.is_pro
    ? " pro"
    : subscription.limit_reached
      ? " limit"
      : ""

  const unlockTitle = subscription.is_pro
    ? "DriveCare Pro"
    : subscription.limit_reached
      ? "Upgrade to Pro"
      : "DriveCare Pro"

  const unlockSub = subscription.is_pro
    ? "Active · Unlimited AI"
    : subscription.weekly_limit_reached
      ? "Weekly limit (10/10) · $3.99/mo"
      : subscription.daily_limit_reached
        ? `Daily limit (0/3) · ${subscription.weekly_remaining ?? 0}/10 wk`
        : `${subscription.daily_remaining ?? 3}/${subscription.daily_limit ?? 3} today · ${subscription.weekly_remaining ?? 10}/${subscription.weekly_limit ?? 10} wk`

  return (
    <aside className="dc-sidebar">

      {/* Main Navigation */}
      <nav className="dc-nav-menu">

        <button
          className="dc-nav-item"
          onClick={() => navigate("/home")}
        >
          <span className="dc-nav-icon">⌂</span>
          <span>Home</span>
        </button>


        <button
          className="dc-nav-item"
          onClick={() => navigate("/maintenance")}
        >
          <span className="dc-nav-icon">🔧</span>
          <span>Maintenance</span>
        </button>


        <button
          className="dc-nav-item"
          onClick={() => navigate("/community")}
        >
          <span className="dc-nav-icon">👥</span>
          <span>Community</span>
        </button>

        <button
          className="dc-nav-item"
          onClick={() => navigate("/pricing")}
        >
          <span className="dc-nav-icon">👑</span>
          <span>DriveCare Pro</span>
        </button>

      </nav>


      {/* Bottom Section */}
      <div className="dc-sidebar-footer">

        <button
          type="button"
          className={`dc-unlock-card${unlockStateClass}`}
          onClick={() => navigate("/pricing")}
        >

          <div className="dc-unlock-icon">
            {subscription.limit_reached && !subscription.is_pro ? "🔒" : "👑"}
          </div>

          <div className="dc-unlock-info">

            <h4>
              {unlockTitle}
            </h4>

            <p>
              {unlockSub}
            </p>

          </div>

          <span className="dc-arrow">
            ›
          </span>

        </button>


        <div className="dc-bottom-links">

          {isLoggedIn() ? (

            <button
              className="dc-bottom-link"
              onClick={handleLogout}
            >
              <span>↪</span>
              <span>Log Out</span>
            </button>

          ) : (

            <button
              className="dc-bottom-link"
              onClick={() => navigate("/login")}
            >
              <span>↪</span>
              <span>Log In</span>
            </button>

          )}

        </div>

      </div>

    </aside>
  )
}

export default Navbar
