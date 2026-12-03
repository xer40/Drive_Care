/**
 * Profile page (work in progress): headings and sections for profile, account info, notifications and
 * privacy.
 *
 * **Module name:** client/profile  
 * **Programmer(s):** Sopnel Saha  
 * **Date:** 2026-11-01 (last updated 2026-11-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Profile()`: no props; returns the page layout.
 *
 * @module client/profile
 * @author Sopnel Saha
 * @since 2026-11-01 (last updated 2026-11-02)
 */
import React from 'react'
import './profile.css'
export default function Profile() {
  return (
    <div>
      <h1 className="header">Profile</h1>
      <p className = "subheader">Manage your account and personal information</p>
      

    <div className = "profile-section">
      <div className = "pfp-section">
        
      </div>
       </div>

    
    <div className="account-info">


      </div>

    <div className="notifications">


      </div>

      <div className="privacy">


      </div>


    </div>

    
  )
}