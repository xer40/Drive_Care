/**
 * Sign-up page.
 *
 * **Module name:** client/Register  
 * **Programmer(s):** Sopnel Saha, Daniel Ray, Shafayat Ahmed Khan Chowdhury, Kevin Aguilar  
 * **Date:** 2026-10-07 (last updated 2026-12-05)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Register()`: shows the sign-up form.
 * - `handleChange(e)`: updates `formData` as the user types.
 * - `handleRegister(e)`: checks the email format and that the password has no spaces and isn't the
 *   username or email, POSTs `{ username, email, password }` to `/api/register`, saves the returned JWT
 *   and goes to `/home`.
 *
 * **Important data structures:**
 *
 * `formData` state `{ username, email, password }`.
 *
 * **Algorithm / design choice:**
 *
 * Inputs are checked in the browser for quick feedback; the server checks them again because requests do
 *   not have to come from this page.
 *
 * @module client/Register
 * @author Sopnel Saha, Daniel Ray, Shafayat Ahmed Khan Chowdhury, Kevin Aguilar
 * @since 2026-10-07 (last updated 2026-12-05)
 */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { saveToken } from './auth.js'
import AuthLayout, { AuthField, PasswordField, UserIcon, MailIcon, ArrowRightIcon } from './AuthLayout.jsx'
import registerImage from './assets/registerbg.png'

const backend = import.meta.env.VITE_BACKEND_LINK || 'http://localhost:5001';

function Register() {
  const navigate = useNavigate()

  // 1. Unified state variable for tracking credentials
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email:'',
  })

  // Provides 

  const [status, setStatus] = useState({ text: '', error: false })
  const [submitting, setSubmitting] = useState(false)

  //if password is typed in, it checks whether or not username or email match with password field
  //then rejects it if theres a match, even if lowercased
  const idMatch = formData.password.length > 0 &&
    [formData.username, formData.email].some(accountValue =>
      accountValue.length > 0 && formData.password.toLowerCase() === accountValue.toLowerCase()
    )

//to reject symbols on the username field

  const handleChange = (e) => {
    const value = e.target.name === 'username'
      ? e.target.value.replace(/[^a-zA-Z0-9]/g, '')
      : e.target.value

    setFormData({
      ...formData,
      [e.target.name]: value
    })
  }

  const handleRegister = async (event) => {
    event.preventDefault() // Prevents fallback page reload

    if (idMatch) {
      setStatus({ text: 'Password cannot be email or username. Please try another.', error: true })
      return
    }

    // --- EMAIL VALIDATION LOGIC ---
    // This regex ensures there is text, an @, a domain name, and ends strictly with a dot followed by letters (like .com or .net)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

    if (!emailRegex.test(formData.email)) {
      setStatus({ text: 'Enter a valid email address (e.g., name@domain.com or .net).', error: true })
      return // Stop the function here so it doesn't send the fetch request
    }

    if(/\s/.test(formData.password)) {
      setStatus({
        text: 'Password cannot contain spaces',
        error: true
      })
      return
    }
    // ------------------------------

    setStatus({ text: '', error: false })
    setSubmitting(true)

    try {
      // Points directly to the local backend port hosting your API routes
      const response = await fetch(`${backend}/api/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData) // Destructures seamlessly into req.body
      })

      const data = await response.json()

      if (response.ok) {
        // Registering also logs the user in: keep the JWT so authenticated requests work right away
        saveToken(data.token)
        navigate('/home')
      } else {
        setStatus({ text: data.message || 'Registration failed.', error: true })
      }
    } catch (error) {
      console.error('Network Error:', error)
      setStatus({ text: 'Network error. Is your backend server running?', error: true })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      image={registerImage}
      heading= { <h1>Your garage <br / > All in one place</h1> }
      tagline="Log every service, get reminders before things are due, and ask our AI assistant when something feels off."
      footer={<>Already have an account? <Link to="/">Sign in</Link></>}
    >
      <h1>Create your account</h1>
      <p className="auth-subtitle">
        Set up your free account to start tracking your vehicles and maintenance.
      </p>

      {/* 4. Registration form interface targeting onSubmit */}
      <form onSubmit={handleRegister} className="auth-form">
        <AuthField
          label="Username"
          icon={<UserIcon />}
          type="text"
          name="username"
          placeholder="Choose a username"
          autoComplete="username"
         minLength = {3} //asks for a username with min 3 characters to prevent random spam
          pattern = "[a-zA-Z0-9]+"  //username must be in letters and numbers only to prevent symbol spam
          value={formData.username}
          onChange={handleChange}
          required
        />

        <AuthField
          label="Email"
          icon={<MailIcon />}
          type="email"
          name="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={formData.email}
          onChange={handleChange}
          required
        />

        <PasswordField
          label="Password"
          name="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          minLength={8}
          value={formData.password}
          onChange={handleChange}
          required
        />

        <button type="submit" className="auth-submit" disabled={submitting}>
          {submitting ? 'Creating account...' : <>Create account <ArrowRightIcon /></>}
        </button>
      </form>

    
    {/*If there is a match, the password is rejected and message is printed */}

      {(idMatch || status.text) && (
        <p className={`auth-status${idMatch || status.error ? ' error' : ''}`}>
          {idMatch ? 'Password cannot be your username or email. Please try another.' : status.text}
        </p>
      )}
    </AuthLayout>
  )
}

export default Register
