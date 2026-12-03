import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import './profile.css';
import { getTokenPayload } from "./auth.js";
import { useSubscription } from "./subscriptionContext.js";



export default function Profile() {
  const navigate = useNavigate()
  const { subscription } = useSubscription()

  const[accOpen, setAccOpen] = useState(false)
  const[privOpen, setPrivOpen] = useState(false)
  
  const userPayload = getTokenPayload()
  
  const username = userPayload?.username || "User"
  const email = userPayload?.email || "No email set"


  function arrowDir(isOpen) {

    if (isOpen) {

      return ' ∨ ';
    }
    
    return ' ❯ ';
  }

 
return (
    <div>

      <h1 className="header">Profile</h1>
      <p className = "subheader">Manage your account and personal information</p>
      
    {/*Section 1*/}

  <div className = "profile-section">


    <div className = "pfp-section">

     {username.charAt(0).toUpperCase()}
      
    </div>

  <div className = "top-part">
    <button className = "edit-profile-btn">
      <svg
        className="edit-profile-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
      >
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    
      </svg>
      <span>Edit Profile</span>
      
    </button>

     <div className = "username">

      <p>@{username}</p>
   </div>

   <div className = "display-name">

   </div>

   <div className= "email-label">
    <p> Email </p>
   </div>

    <div className= "location-label">
    <p> Location </p>
   </div>

   <div className = "email">
      <p>{email}</p>
    </div>

    </div>

    <div className = "bottom-part">
       <svg className="email-icon"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor" >
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>

    <svg className="location-icon"
          fill="none"
          viewBox= "0 0 24 24"
          stroke="currentColor" >
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
   <circle cx="12" cy="10" r="3" />
    </svg>
  
  </div>


    </div>


   

    
    <div className="account-info">
    <svg className="profile-icon"
     fill="none"
     stroke="currentColor"
     viewBox="0 0 24 24" >
    
  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
  <circle cx="12" cy="7" r="4" />
</svg>





    <div>
      <p className="account-info-header">Account Information</p>
    
    </div>
      
      <div>
      <p className="account-info-subheader">Update your name, email, and password</p>

      </div>

      <button className = "account-arrow"
        onClick={() => setAccOpen(!accOpen)}> 

        {arrowDir(accOpen)}
        
        </button>


      </div>

      {accOpen && ( <div className = "account-dropdown">
       
        </div>

      )}


      <div className="privacy">

        <svg className = "shield-icon"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24" >

            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            
        </svg>

        <p className="privacy-header">Privacy</p>
        <p className="privacy-subheader">Control your account visibility</p>


       <button className = "privacy-arrow"
        onClick={() => setPrivOpen(!privOpen)}> 

        {arrowDir(privOpen)}
        
        </button>
        </div>

          {privOpen && ( <div className = "privacy-dropdown">
       
        </div>

    
  )}

      <div className="membership-card">
        <div className="membership-card-info">
          <span className="membership-eyebrow">DRIVECARE AI MEMBERSHIP</span>
          <h3>
            {subscription.is_pro
              ? '👑 DriveCare Pro — $3.99 USD/month'
              : subscription.weekly_limit_reached
                ? '🔒 Free Tier — Weekly limit reached (10/10 used)'
                : subscription.daily_limit_reached
                  ? `⏳ Free Tier — Daily limit reached (${subscription.weekly_remaining ?? 0}/10 left this week)`
                  : `✨ Free Tier — ${subscription.daily_remaining ?? 3}/${subscription.daily_limit ?? 3} today · ${subscription.weekly_remaining ?? 10}/${subscription.weekly_limit ?? 10} this week`}
          </h3>
          <p>
            {subscription.is_pro
              ? 'Unlimited AI diagnostics unlocked across all your vehicles.'
              : 'Includes 3 free AI prompts per day (up to 10/week), or $3.99/month for unlimited AI access.'}
          </p>
        </div>
        <button
          type="button"
          className="membership-btn"
          onClick={() => navigate('/pricing')}
        >
          {subscription.is_pro ? 'Manage Plan' : 'Upgrade to Pro'}
        </button>
      </div>
    </div>

);
}