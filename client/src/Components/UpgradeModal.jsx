/**
 * Pop-up for upgrading to DriveCare Pro ($3.99/month) when a free user reaches the AI prompt limit.
 *
 * **Module name:** client/Components/UpgradeModal  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-30 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `UpgradeModal()`: shows the plan and a card form; Escape closes it.
 * - `handleSubmit(event)`: checks the card fields, then calls `upgradeToPro` from the subscription context
 *   (POST `/api/subscription/upgrade`). Payment is simulated.
 * - `fillDemoCard()`: fills a test card for demos; `formatCardNumber(value)` -> digits grouped in fours.
 *
 * **Important data structures:**
 *
 * `cardholderName`, `cardNumber`, `expiry`, `cvc` form state.
 *
 * @module client/Components/UpgradeModal
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-30 (last updated 2026-12-02)
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatResetTime, useSubscription } from '../subscriptionContext.js'
import '../Styles/pricing.css'

const formatCardNumber = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ')
}

function UpgradeModal() {
  const navigate = useNavigate()
  const {
    subscription,
    closeUpgradeModal,
    upgradeToPro,
  } = useSubscription()

  const [cardholderName, setCardholderName] = useState('')
  const [cardNumber, setCardNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvc, setCvc] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [upgraded, setUpgraded] = useState(false)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeUpgradeModal()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeUpgradeModal])

  const fillDemoCard = () => {
    setCardholderName('Kevin Aguilar')
    setCardNumber('4242 4242 4242 4242')
    setExpiry('12/28')
    setCvc('424')
    setError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const digits = cardNumber.replace(/\D/g, '')
    if (!cardholderName.trim()) {
      setError('Enter a cardholder name (or click Fill Demo Card).')
      return
    }
    if (digits.length < 12) {
      setError('Enter a valid card number (or click Fill Demo Card).')
      return
    }

    setSubmitting(true)
    setError('')
    try {
      await upgradeToPro({
        cardNumber: digits,
        cardholderName: cardholderName.trim(),
      })
      setUpgraded(true)
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? "Can't reach the server. Is the backend running?"
          : err.message
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="dc-upgrade-backdrop" onClick={closeUpgradeModal}>
      <div
        className="dc-upgrade-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dc-upgrade-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dc-upgrade-header">
          <div className="dc-upgrade-brand">
            <span className="dc-upgrade-crown" aria-hidden="true">👑</span>
            <div>
              <span className="dc-upgrade-eyebrow">DRIVECARE PRO</span>
              <h2 id="dc-upgrade-title">Unlimited AI Diagnostics</h2>
            </div>
          </div>
          <button
            type="button"
            className="dc-upgrade-close"
            onClick={closeUpgradeModal}
            aria-label="Close upgrade modal"
          >
            ✕
          </button>
        </div>

        {upgraded ? (
          <div className="dc-upgrade-success">
            <div className="dc-upgrade-success-icon" aria-hidden="true">✓</div>
            <h3>You&apos;re on DriveCare Pro!</h3>
            <p>
              Unlimited AI diagnostic prompts are now unlocked across your vehicles and maintenance history.
            </p>
            <div className="dc-upgrade-success-actions">
              <button
                type="button"
                className="dc-upgrade-submit"
                onClick={closeUpgradeModal}
              >
                Continue with DriveCare AI →
              </button>
            </div>
          </div>
        ) : (
          <div className="dc-upgrade-body">
            {subscription.limit_reached && (
              <div className="dc-upgrade-limit-banner">
                {subscription.daily_limit_reached && !subscription.weekly_limit_reached ? (
                  <>
                    ⏳ You&apos;ve reached your <strong>daily limit of {subscription.daily_limit ?? 3} free AI prompts</strong> (resets{' '}
                    <strong>{formatResetTime(subscription.daily_resets_at)}</strong>). Subscribe to DriveCare Pro for unlimited AI diagnostics right now.
                  </>
                ) : (
                  <>
                    🔒 You&apos;ve reached your <strong>weekly limit of {subscription.weekly_limit ?? 10} free AI prompts</strong> (resets{' '}
                    <strong>{formatResetTime(subscription.weekly_resets_at)}</strong>). Subscribe to continue diagnosing with AI.
                  </>
                )}
              </div>
            )}

            <div className="dc-upgrade-price-box">
              <div>
                <span className="dc-upgrade-plan-label">DriveCare Pro Monthly</span>
                <div className="dc-upgrade-price-row">
                  <span className="dc-upgrade-price">$3.99</span>
                  <span className="dc-upgrade-period">USD / month</span>
                </div>
              </div>
              <span className="dc-upgrade-badge">Unlimited AI</span>
            </div>

            <ul className="dc-upgrade-perks">
              <li>✓ Unlimited AI diagnostic questions &amp; follow-ups</li>
              <li>✓ Deep service record &amp; reminder cross-checking</li>
              <li>✓ Multi-vehicle troubleshooting context</li>
              <li>✓ Cancel anytime — keep all vehicles &amp; logs free</li>
            </ul>

            <form className="dc-checkout-form" onSubmit={handleSubmit}>
              <div className="dc-checkout-top">
                <span>Payment Details</span>
                <button
                  type="button"
                  className="dc-demo-fill-btn"
                  onClick={fillDemoCard}
                >
                  Fill Demo Card
                </button>
              </div>

              <div className="dc-checkout-field">
                <label htmlFor="dc-cardholder">Cardholder Name</label>
                <input
                  id="dc-cardholder"
                  type="text"
                  placeholder="Kevin Aguilar"
                  value={cardholderName}
                  onChange={(e) => setCardholderName(e.target.value)}
                />
              </div>

              <div className="dc-checkout-field">
                <label htmlFor="dc-card-number">Card Number</label>
                <input
                  id="dc-card-number"
                  type="text"
                  inputMode="numeric"
                  placeholder="4242 4242 4242 4242"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                />
              </div>

              <div className="dc-checkout-row">
                <div className="dc-checkout-field">
                  <label htmlFor="dc-card-expiry">Expiry</label>
                  <input
                    id="dc-card-expiry"
                    type="text"
                    placeholder="MM/YY"
                    maxLength={5}
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                  />
                </div>
                <div className="dc-checkout-field">
                  <label htmlFor="dc-card-cvc">CVC</label>
                  <input
                    id="dc-card-cvc"
                    type="text"
                    inputMode="numeric"
                    placeholder="424"
                    maxLength={4}
                    value={cvc}
                    onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  />
                </div>
              </div>

              {error && <p className="dc-checkout-error">{error}</p>}

              <p className="dc-checkout-demo-note">
                Demo checkout — no real card is charged.
              </p>

              <div className="dc-checkout-actions">
                <button
                  type="button"
                  className="dc-checkout-link-btn"
                  onClick={() => {
                    closeUpgradeModal()
                    navigate('/pricing')
                  }}
                >
                  Compare Plans
                </button>
                <button
                  type="submit"
                  className="dc-upgrade-submit"
                  disabled={submitting}
                >
                  {submitting ? 'Activating Pro...' : 'Subscribe to DriveCare Pro — $3.99/mo'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}

export default UpgradeModal
