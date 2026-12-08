/**
 * Profile page: your display name, email and AI plan, with sections to change the display name, email and
 *   password.
 *
 * **Module name:** client/profile  
 * **Programmer(s):** Sopnel Saha, Angel Saavedra, Shafayat Ahmed Khan Chowdhury, Daniel Ray  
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
 * - `cancelPassChange()`: closes the password form.
 *
 * **Important data structures:**
 *
 * `passwords` form state `{ current_password, new_password, confirm_password }`; `accOpen` / `privOpen`
 *   section state.
 *
 * @module client/profile
 * @author Sopnel Saha, Angel Saavedra, Shafayat Ahmed Khan Chowdhury, Daniel Ray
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


  const pencilIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  )

  return (
    <div className="profile-page">

      <div className="profile-header">
        <h1>Profile</h1>
        <p>Manage your account and personal information</p>
      </div>

      {/* Who you are */}
      <section className="profile-card profile-hero">
        <div className="profile-avatar" aria-hidden="true">
          {username.charAt(0).toUpperCase()}
        </div>

        <div className="profile-hero-info">
          <h2>{displayName}</h2>
          <p className="profile-username">@{username}</p>

          <div className="profile-facts">
            <div className="profile-fact">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <div>
                <span>Email</span>
                <strong>{email}</strong>
              </div>
            </div>

            <div className="profile-fact">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <div>
                <span>Location</span>
                <strong>{location}</strong>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          className="profile-outline-btn"
          onClick={() => {
            setAccOpen(true)
            accountRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
          }}
        >
          {pencilIcon}
          Edit Profile
        </button>
      </section>

      {/* AI plan */}
      <section className="profile-card membership-card">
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
        <button type="button" className="profile-primary-btn" onClick={() => navigate('/pricing')}>
          {subscription.is_pro ? 'Manage Plan' : 'Upgrade to Pro'}
        </button>
      </section>

      {/* Account information: email, password and display name */}
      <section className="profile-card profile-section" ref={accountRef}>
        <button
          type="button"
          className="profile-section-toggle"
          aria-expanded={accOpen}
          onClick={() => setAccOpen(!accOpen)}
        >
          <span className="profile-section-icon" aria-hidden="true">
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
          <span className="profile-section-text">
            <strong>Account Information</strong>
            <span>Update your email, display name and password</span>
          </span>
          <span className={`profile-chevron${accOpen ? ' open' : ''}`} aria-hidden="true">❯</span>
        </button>

        {accOpen && (
          <div className="profile-section-body">

            {/* Email */}
            <div className="profile-row">
              <span className="profile-row-label">Email</span>
              {!emailEdit ? (
                <>
                  <span className="profile-row-value">{email}</span>
                  <button
                    type="button"
                    className="profile-icon-btn"
                    aria-label="Change email"
                    onClick={() => {
                      setEditedEmail(email);
                      setEmailEdit(true);
                      setErrorMsg("");
                    }}
                  >
                    {pencilIcon}
                  </button>
                </>
              ) : (
                <div className="profile-row-edit">
                  <input type="email" value={editedEmail} onChange={(e) => setEditedEmail(e.target.value)} />
                  <div className="profile-row-actions">
                    <button type="button" className="profile-outline-btn" onClick={() => { setEmailEdit(false); setErrorMsg(""); }}>
                      Cancel
                    </button>
                    <button type="button" className="profile-primary-btn" onClick={handleChangeEmail}>Save</button>
                  </div>
                  {errorMsg && <p className="profile-error">{errorMsg}</p>}
                </div>
              )}
            </div>

            {/* Password */}
            <div className="profile-row">
              <span className="profile-row-label">Password</span>
              {passEdit === "closed" && (
                <>
                  <span className="profile-row-value">••••••••</span>
                  <button type="button" className="profile-icon-btn" aria-label="Change password" onClick={() => setPassEdit("current")}>
                    {pencilIcon}
                  </button>
                </>
              )}

              {passEdit === "current" && (
                <div className="profile-row-edit">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={passwords.current_password}
                    onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })}
                  />
                  <div className="profile-row-actions">
                    <button type="button" className="profile-outline-btn" onClick={cancelPassChange}>Cancel</button>
                    <button type="button" className="profile-primary-btn" onClick={handlePassVerification}>Continue</button>
                  </div>
                </div>
              )}

              {passEdit === "new" && (
                <div className="profile-row-edit">
                  <input
                    type="password"
                    value={passwords.new_password}
                    placeholder="New password (min length: 8)"
                    onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })}
                  />
                  <input
                    type="password"
                    value={passwords.confirm_password}
                    placeholder="Confirm new password"
                    onChange={(e) => setPasswords({ ...passwords, confirm_password: e.target.value })}
                  />
                  <div className="profile-row-actions">
                    <button type="button" className="profile-outline-btn" onClick={cancelPassChange}>Cancel</button>
                    <button type="button" className="profile-primary-btn" onClick={handleChange}>Confirm</button>
                  </div>
                </div>
              )}
            </div>

            {/* Display name */}
            <div className="profile-row">
              <span className="profile-row-label">Display Name</span>
              {!displayEdit ? (
                <>
                  <span className="profile-row-value">{displayName}</span>
                  <button
                    type="button"
                    className="profile-icon-btn"
                    aria-label="Change display name"
                    onClick={() => {
                      setEditedDisplay(displayName);
                      setDisplayEdit(true);
                    }}
                  >
                    {pencilIcon}
                  </button>
                </>
              ) : (
                <div className="profile-row-edit">
                  <input
                    type="text"
                    placeholder="Enter display name"
                    value={editedDisplay}
                    maxLength={15}
                    onChange={(e) => setEditedDisplay(e.target.value)}
                  />
                  <div className="profile-row-actions">
                    <button type="button" className="profile-outline-btn" onClick={() => setDisplayEdit(false)}>Cancel</button>
                    <button type="button" className="profile-primary-btn" onClick={handleDisplayChange}>Confirm</button>
                  </div>
                </div>
              )}
            </div>

          </div>
        )}
      </section>

      {/* Privacy */}
      <section className="profile-card profile-section">
        <button
          type="button"
          className="profile-section-toggle"
          aria-expanded={privOpen}
          onClick={() => setPrivOpen(!privOpen)}
        >
          <span className="profile-section-icon" aria-hidden="true">
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </span>
          <span className="profile-section-text">
            <strong>Privacy</strong>
            <span>Control your account visibility</span>
          </span>
          <span className={`profile-chevron${privOpen ? ' open' : ''}`} aria-hidden="true">❯</span>
        </button>

        {privOpen && (
          <div className="profile-section-body">
            <div className="profile-row">
              <span className="profile-row-label">Account Visibility</span>
              <span className="profile-row-value">Public</span>
            </div>
            <p className="profile-note">Changing your visibility is coming in a future update.</p>
          </div>
        )}
      </section>

    </div>
  );
}
