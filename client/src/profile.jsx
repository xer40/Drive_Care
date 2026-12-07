/**
 * Profile page: your display name, email and AI plan, with sections to change the display name, email and
 *   password.
 *
 * **Module name:** client/profile  
 * **Programmer(s):** Sopnel Saha, Angel Saavedra, Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-01 (last updated 2026-12-07)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Profile()`: loads the profile (`loadUserProfile`, GET `/api/users/me`) and shows it.
 * - `handleDisplayChange()`, `handleChangeEmail()`: PATCH `/api/users/me` with the new display name or
 *   email.
 * - `handlePassVerification()`: checks the current password (POST `/api/users/me/password/verify`);
 *   `handleChange()` then saves the new one (PUT `/api/users/me/password`) after checking it matches, is
 *   8+ characters, has no spaces and doesn't contain the username or email.
 * - `cancelPassChange()`, `arrowDir(isOpen)`: close the password form; arrow for each section.
 *
 * **Important data structures:**
 *
 * `passwords` form state `{ current_password, new_password, confirm_password }`; `accOpen` / `privOpen`
 *   section state.
 *
 * @module client/profile
 * @author Sopnel Saha, Angel Saavedra, Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-01 (last updated 2026-12-07)
 */
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import './profile.css';
import { getTokenPayload, authFetch } from "./auth.js";
import { useSubscription } from "./subscriptionContext.js";



export default function Profile() {
  const navigate = useNavigate()
  const { subscription } = useSubscription()

  const[accOpen, setAccOpen] = useState(false)
  // Edit Profile opens the Account Information section, where the name, email and password are edited
  const accountRef = useRef(null)
  const[privOpen, setPrivOpen] = useState(false)
  
  const userPayload = getTokenPayload();

  
  const username = userPayload?.username || "User"
  const [email, setEmail] = useState( userPayload?.email);

  const [emailEdit, setEmailEdit] = useState(false);
  const [editedEmail, setEditedEmail] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const [passEdit, setPassEdit] = useState("closed");
  const [passwords, setPasswords] = useState({ 
    
    current_password: "", new_password: "", confirm_password: "" });

  const [displayName, setDisplayName] = useState (userPayload?.displayName || "Display name not set");
  const [displayEdit, setDisplayEdit] = useState(false);
  const [editedDisplay, setEditedDisplay] = useState("");


  const [location] = useState(userPayload?.location || "No location set");

 useEffect(() => {
    async function loadUserProfile() {
      try {
        const data = await authFetch("/api/users/me");
          setEmail(data.user.email);
        
        setDisplayName(data.user.display_name || "Display name not set");
    
      } catch (error) {
        console.error("Error loading", error);
      }
    };
    loadUserProfile();

  }, []);

  function cancelPassChange() {
    setPassEdit("closed");
    setPasswords({
      current_password: "",
      new_password: "",
      confirm_password: ""
    });
  }
  
  async function handleDisplayChange() {

    if(editedDisplay.trim().length === 0) {

      alert("Display cannot be empty. Cancel to leave current display name");
      return;
    }

    try { 

      const data = await authFetch("/api/users/me", 

        {  method: "PATCH", 
          body: {
            display_name: editedDisplay.trim()
          }
        }

      );

       setDisplayName(data.user.display_name);
        setDisplayEdit(false);

    } catch {

      alert("Display name couldn't be updated. Please try again");
    }

  }


  async function handleChangeEmail() {

    try {
      const data = await authFetch("/api/users/me", {
        method: "PATCH",
        body: {
          email: editedEmail 
        }
        
      });

      setEmail(data.user.email);
      setEmailEdit(false);
      setErrorMsg("");
    }

    catch (error) {
      console.error("Error updating email:", error);
     alert(error.message || "An error occurred while updating the email.");
    }
  }

 

  async function handlePassVerification() {

    if (!passwords.current_password) {
      alert("Please enter your current password.");
      return;
    }

    try {
      await authFetch("/api/users/me/password/verify", {
        method: "POST",
        body: {
          current_password: passwords.current_password

        }
      });

      alert("Password has been verified!"); 
      setPassEdit("new");
    } catch (error) {
      alert(error.message || "Password is incorrect");
      setPassEdit("closed");

      setPasswords({
        ...passwords,
        current_password: ""
      });
    
    }
  }

  async function handleChange() {

    if (passwords.new_password === passwords.current_password) {
      alert("New password cannot be the same as current one. Please try again.");
      return;
    }

    if (passwords.new_password !== passwords.confirm_password) {
      alert("Passwords don't match. Please try again.");
      return;
    }

    if(passwords.new_password.length < 8) {

      alert("Password must contain at least 8 characters.");
      return;
    }

    if(/\s/.test(passwords.new_password)) {
      alert("Password cannot contain spaces");
      return;
    }

    if (userPayload?.username && passwords.new_password.toLowerCase().includes(
      userPayload.username.toLowerCase()
    )
    
    ) { 

      alert("Password cannot contain username.");
      return;

    }

  if  (userPayload?.email && passwords.new_password.toLowerCase().includes(
      userPayload.email.toLowerCase())) {

        alert("Password cannot contain email!");
        return;


      }


    try {

      await authFetch("/api/users/me/password", {
        method: "PUT",

        body: {
          current_password: passwords.current_password, new_password: passwords.new_password
        }
        

      })

      alert("Password updated successfully!");
      setPassEdit("closed");
      setPasswords({
        current_password: "", new_password: "", confirm_password: ""
      });
    }
      catch {
        alert("Password could not be updated.");
      }
  }


  function arrowDir(isOpen) {

    if (isOpen) {

      return ' ∨ ';
    }
    
    return ' ❯ ';
  }

 
return (
    <div className="profile-page">

      <header className="profile-header-block">
        <h1 className="header">Profile</h1>
        <p className="subheader">Manage your account and personal information</p>
      </header>

      {/*Section 1*/}

      <div className="profile-section">

        <div className="pfp-section">
          {username.charAt(0).toUpperCase()}
        </div>

        <div className="profile-details">
          <div className="profile-top-row">
            <div className="profile-identity">
              <div className="topDisplay">
                <p>{displayName}</p>
              </div>

              <div className="username">
                <p>@{username}</p>
              </div>
            </div>

            <button
              className="edit-profile-btn"
              onClick={() => {
                setAccOpen(true)
                accountRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }}
            >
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
          </div>

          <div className="profile-meta-row">
            <div className="profile-meta-item">
              <svg
                className="email-icon"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <div className="profile-meta-text">
                <div className="email-label">
                  <p>Email</p>
                </div>
                <div className="email">
                  <p>{email}</p>
                </div>
              </div>
            </div>

            <div className="profile-meta-item">
              <svg
                className="location-icon"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <div className="profile-meta-text">
                <div className="location-label">
                  <p>Location</p>
                </div>
                <div className="location">
                  {location}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <div className="profile-accordion">
        <div className="account-info" ref={accountRef}>
          <svg
            className="profile-icon"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>

          <div className="profile-section-copy">
            <p className="account-info-header">Account Information</p>
            <p className="account-info-subheader">Update your email, display name and password</p>
          </div>

          <button
            className="account-arrow"
            onClick={() => setAccOpen(!accOpen)}
          >
            {arrowDir(accOpen)}
          </button>
        </div>

        {/*Account Dropdown */}

        {accOpen && ( <div className = "account-dropdown">
        
        {/*Email Editing*/}

        {!emailEdit && (
        <div className = "email-sect"> Email: {email}
        
        <button className = "change-email-btn"
        onClick={() => {

          setEditedEmail(email);
          setEmailEdit(true);
          setErrorMsg("");
        }}
        >

          <svg 

            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth= "2"
            strokeLinecap= "round"
            strokeLinejoin = "round"
          >

          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          <path d="m15 5 4 4" />
          </svg>

        </button>

       
        </div>

      )}

      {emailEdit && 
      
      (<div className = "email-editing">
        <div className = "email-header">
          Email:
        </div>
        
        <input 
        type = "email"
        value = {editedEmail}
        onChange = {(e) => setEditedEmail(e.target.value)}
    
        className= "input-email"/>

        <button 
        
          className= "save-email"
          onClick = {handleChangeEmail}>
            Save
          </button>

        {errorMsg && <p className="error-msg">
          {errorMsg} </p>}
        </div>
      )}

      {/*password edit section*/}

        {passEdit === "closed" && (
        <div className = "password-sect"> Password: ********

          <button className = "changepass-btn"
           
           onClick={() => setPassEdit ("current")}

          >
            
            <svg 

            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth= "2"
            strokeLinecap= "round"
            strokeLinejoin = "round"
          >

          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          <path d="m15 5 4 4" />
          </svg>

            
          </button>

          </div>
        )}


        {passEdit === "current" && (

          <div className = "pass-editing">
            <input
            type = "password"
              placeholder= "Current password"
              value = {passwords.current_password}
              onChange= {(e) => setPasswords({...passwords, current_password: e.target.value})
            
        
        } />

        <button
          type="button"
          className ="contbutton"
          onClick = {handlePassVerification}
          >
          Continue
        </button>

        <button
          type="button"
          className="cancel-btn"
          onClick={cancelPassChange}
        >
          Cancel
        </button>

       
      </div>   )}

      {passEdit === "new" && (

        <div className = "newpass">

            <input
            type = "password"
            value= {passwords.new_password}
            placeholder= "New password (min length: 8)"
            onChange= {(e) => setPasswords({...passwords, new_password: e.target.value})}
            />
      
  <input
     
      type = "password"
      value = {passwords.confirm_password}
      placeholder = "Confirm new password" 
      onChange = {(e) =>
        setPasswords({
          ...passwords,
          confirm_password: e.target.value
        })
      }
    />

    <button 
      type="button"
      onClick= {handleChange}
      >
        Confirm
      </button>

      <button
        type="button"
        className="password-cancel-btn"
        onClick={cancelPassChange}
      >
        Cancel
      </button>
  
       </div>)}


    {!displayEdit && (
      <div className = "name-change">

        <p> Display Name: {displayName} </p>


        <button className = "change-name-btn"

          onClick= {() => {

            setEditedDisplay(displayName);
            setDisplayEdit(true);
          }
          
          } >
         <svg 

            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth= "2"
            strokeLinecap= "round"
            strokeLinejoin = "round"
          >

          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          <path d="m15 5 4 4" />

          </svg>
          </button>

      </div>
      )}


      {displayEdit && (

        <div className = "name-edit">

          <p> Display Name: </p>
        
        <input 

          type = "text"
          placeholder= "Enter display name"
          value = {editedDisplay}
          maxLength = {15}
          onChange = {(e) => setEditedDisplay(e.target.value)}
        />

        <button 
          className = "confirm-display"
          onClick = {handleDisplayChange} >

              Confirm 

          </button>
        
        <button onClick = {() => setDisplayEdit(false)}
          className = "cancel-display">
         
          Cancel
        </button>

</div>
      )}


    </div>
  
  )}
      </div>
    
    {/*Privacy Section*/}

      <div className="profile-accordion">
        <div className="privacy">
          <svg
            className="shield-icon"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>

          <div className="profile-section-copy">
            <p className="privacy-header">Privacy</p>
            <p className="privacy-subheader">Control your account visibility</p>
          </div>

          <button
            className="privacy-arrow"
            onClick={() => setPrivOpen(!privOpen)}
          >
            {arrowDir(privOpen)}
          </button>
        </div>

        {privOpen && ( <div className = "privacy-dropdown">

            <div className = "privacy-sect">
             Account Visibility: Public
              </div>
            <div className = "update">
              Changes may not reflect due to feature still in progress.
              </div>
       
        </div>

    
  )}
      </div>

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
