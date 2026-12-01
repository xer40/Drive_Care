import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSubscription } from '../subscriptionContext.js'
import '../Styles/pricing.css'

const formatDate = (iso) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function Pricing() {
  const navigate = useNavigate()
  const {
    subscription,
    openUpgradeModal,
    cancelSubscription,
    resetTrial,
  } = useSubscription()

  const [busyAction, setBusyAction] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  const used = Math.min(subscription.prompts_used || 0, subscription.free_limit || 3)
  const limit = subscription.free_limit || 3
  const progressPct = Math.round((used / limit) * 100)

  const handleCancel = async () => {
    setBusyAction('cancel')
    setStatusMessage('')
    try {
      await cancelSubscription()
      setStatusMessage('Subscription cancelled. Reverted to the Free plan.')
    } catch (err) {
      setStatusMessage(err.message || 'Could not cancel subscription.')
    } finally {
      setBusyAction('')
    }
  }

  const handleResetTrial = async () => {
    setBusyAction('reset')
    setStatusMessage('')
    try {
      await resetTrial()
      setStatusMessage('Free AI trial reset to 3 prompts.')
    } catch (err) {
      setStatusMessage(err.message || 'Could not reset free trial.')
    } finally {
      setBusyAction('')
    }
  }

  return (
    <div className="dc-pricing-page">
      {/* Hero Banner */}
      <section className="dc-pricing-hero">
        <div className="dc-pricing-hero-copy">
          <span className="dc-pricing-eyebrow">DRIVECARE AI MEMBERSHIP</span>
          <h1>Unlock Unlimited DriveCare AI</h1>
          <p>
            Start with 3 free AI diagnostic prompts to test DriveCare Intelligence on your own vehicle.
            Upgrade anytime for <strong>$3.99 USD/month</strong> for unlimited diagnostics.
          </p>
        </div>

        <div className="dc-pricing-usage-card">
          {subscription.is_pro ? (
            <>
              <div className="dc-usage-top">
                <span className="dc-usage-badge pro">👑 DriveCare Pro Active</span>
                <span className="dc-usage-count">Unlimited Prompts</span>
              </div>
              <p className="dc-usage-sub">
                Full AI diagnostic access enabled across all vehicles in your garage.
              </p>
              <button
                type="button"
                className="dc-pricing-try-btn"
                onClick={() => navigate('/maintenance', { state: { tab: 'diagnostics' } })}
              >
                Open AI Diagnostics →
              </button>
            </>
          ) : (
            <>
              <div className="dc-usage-top">
                <span className={`dc-usage-badge ${subscription.limit_reached ? 'limit' : 'free'}`}>
                  {subscription.limit_reached ? '🔒 Trial Limit Reached' : '✨ Free Trial'}
                </span>
                <span className="dc-usage-count">
                  {used} of {limit} free prompts used
                </span>
              </div>
              <div className="dc-usage-bar" aria-hidden="true">
                <div
                  className={`dc-usage-bar-fill${subscription.limit_reached ? ' full' : ''}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="dc-usage-sub">
                {subscription.limit_reached
                  ? 'Upgrade to DriveCare Pro ($3.99/mo) to continue asking AI diagnostic questions.'
                  : `${subscription.prompts_remaining} free AI ${subscription.prompts_remaining === 1 ? 'prompt' : 'prompts'} remaining before subscription is required.`}
              </p>
            </>
          )}
        </div>
      </section>

      {statusMessage && (
        <div className="dc-pricing-status" role="status">
          {statusMessage}
        </div>
      )}

      {/* Active Pro Membership Details */}
      {subscription.is_pro && (
        <section className="dc-pro-active-card">
          <div>
            <h3>Your DriveCare Pro Subscription</h3>
            <p>
              Plan: <strong>$3.99 USD / month</strong>
              {subscription.card_last4 ? ` · Card ending in •••• ${subscription.card_last4}` : ''}
              {subscription.renews_at ? ` · Renews ${formatDate(subscription.renews_at)}` : ''}
            </p>
          </div>
          <button
            type="button"
            className="dc-cancel-sub-btn"
            onClick={handleCancel}
            disabled={busyAction === 'cancel'}
          >
            {busyAction === 'cancel' ? 'Cancelling...' : 'Cancel Subscription'}
          </button>
        </section>
      )}

      {/* Two-Column Plan Comparison */}
      <section className="dc-plans-grid">
        {/* Free Tier */}
        <article className={`dc-plan-card${!subscription.is_pro ? ' current' : ''}`}>
          <div className="dc-plan-header">
            <div>
              <h2>Free</h2>
              <p className="dc-plan-tagline">Essential tracking &amp; AI trial</p>
            </div>
            {!subscription.is_pro && <span className="dc-plan-pill">Current Plan</span>}
          </div>

          <div className="dc-plan-price">
            <span className="dc-plan-amount">$0</span>
            <span className="dc-plan-interval">USD / month</span>
          </div>

          <ul className="dc-plan-features">
            <li>✓ Unlimited vehicles in My Vehicles</li>
            <li>✓ Maintenance history logs &amp; expense charts</li>
            <li>✓ Full Community feed, posts &amp; comments</li>
            <li>✓ <strong>3 free DriveCare AI</strong> diagnostic prompts</li>
            <li className="muted">✕ Unlimited AI diagnostics &amp; follow-ups</li>
          </ul>

          <button
            type="button"
            className="dc-plan-btn secondary"
            onClick={() => navigate('/maintenance', { state: { tab: 'diagnostics' } })}
          >
            {subscription.limit_reached ? 'Trial Used (0/3 Remaining)' : `Try Free AI (${subscription.prompts_remaining}/3 Left)`}
          </button>
        </article>

        {/* DriveCare Pro Tier */}
        <article className={`dc-plan-card pro${subscription.is_pro ? ' current' : ''}`}>
          <div className="dc-plan-header">
            <div>
              <h2>DriveCare Pro</h2>
              <p className="dc-plan-tagline">Unlimited AI diagnostics for your garage</p>
            </div>
            <span className="dc-plan-pill popular">
              {subscription.is_pro ? 'Active Plan' : 'Most Popular'}
            </span>
          </div>

          <div className="dc-plan-price">
            <span className="dc-plan-amount">$3.99</span>
            <span className="dc-plan-interval">USD / month</span>
          </div>

          <ul className="dc-plan-features">
            <li>✓ Everything in the Free plan</li>
            <li>✓ <strong>Unlimited DriveCare AI</strong> diagnostic prompts</li>
            <li>✓ Full service history &amp; reminder cross-checking</li>
            <li>✓ Multi-vehicle AI troubleshooting context</li>
            <li>✓ Cancel anytime with one click</li>
          </ul>

          {subscription.is_pro ? (
            <button
              type="button"
              className="dc-plan-btn primary"
              onClick={() => navigate('/maintenance', { state: { tab: 'diagnostics' } })}
            >
              Use Unlimited AI Diagnostics →
            </button>
          ) : (
            <button
              type="button"
              className="dc-plan-btn primary"
              onClick={() => openUpgradeModal('pricing')}
            >
              👑 Upgrade to DriveCare Pro — $3.99/mo
            </button>
          )}
        </article>
      </section>

      {/* Demo Testing Bar */}
      <section className="dc-pricing-demo-bar">
        <div>
          <strong>Demo Testing Controls</strong>
          <span>Reset your account back to the 3-prompt free trial anytime to re-test the paywall flow.</span>
        </div>
        <button
          type="button"
          className="dc-demo-reset-btn"
          onClick={handleResetTrial}
          disabled={busyAction === 'reset'}
        >
          {busyAction === 'reset' ? 'Resetting...' : '↻ Reset 3-Prompt Free Trial'}
        </button>
      </section>
    </div>
  )
}

export default Pricing
