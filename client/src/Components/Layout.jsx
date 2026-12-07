/**
 * Shared page frame around every logged-in page: the top bar, the sidebar and the page itself.
 *
 * **Module name:** client/Components/Layout  
 * **Programmer(s):** Angel Saavedra  
 * **Date:** 2026-10-12 (last updated 2026-11-23)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Layout({ children })`: renders Topbar, Navbar and `children` inside the main content area.
 *
 * **Algorithm / design choice:**
 *
 * Composite: each page is nested inside Layout, so the frame is written once for every page.
 *
 * @module client/Components/Layout
 * @author Angel Saavedra
 * @since 2026-10-12 (last updated 2026-11-23)
 */
import Navbar from "./navbar"
import Topbar from "./Topbar"

import "../Styles/layout.css"

function Layout({ children }) {

  return (
    <div className="dc-layout">

      <Topbar />

      <Navbar />

      <div className="dc-main">

        <main className="dc-page-content">
          {children}
        </main>

      </div>

    </div>
  )
}

export default Layout