/**
 * Pricing page: the free plan and DriveCare Pro, with the AI prompts left today and this week.
 *
 * **Module name:** client/Pages/Pricing  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-30 (last updated 2026-12-07)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Pricing()`: shows both plans and the usage bars from the subscription context.
 * - `handleCancel()`: cancels Pro (POST `/api/subscription/cancel`).
 * - `handleResetTrial()`: demo control that resets the free prompt counts (POST `/api/subscription/reset-
 *   trial`).
 * - `formatDate(iso)` -> date shown for the renewal.
 *
 * @module client/Pages/Pricing
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-30 (last updated 2026-12-07)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatResetTime, useSubscription } from '../subscriptionContext.js'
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

  const dailyLimit = subscription.daily_limit || 3
  const weeklyLimit = subscription.weekly_limit || 10
  const dailyUsed = Math.min(subscription.daily_used ?? subscription.prompts_used ?? 0, dailyLimit)
  const weeklyUsed = Math.min(subscription.weekly_used ?? 0, weeklyLimit)
  const dailyPct = Math.round((dailyUsed / dailyLimit) * 100)
  const weeklyPct = Math.round((weeklyUsed / weeklyLimit) * 100)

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
      setStatusMessage('Free AI quota reset (3/day, 10/week).')
    } catch (err) {
      setStatusMessage(err.message || 'Could not reset free quota.')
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
            Enjoy up to <strong>3 free AI prompts per day (10 per week)</strong> to diagnose issues on your vehicles.
            Upgrade anytime for <strong>$3.99 USD/month</strong> for unlimited diagnostics without daily or weekly caps.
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
                  {subscription.weekly_limit_reached
                    ? '🔒 Weekly Limit Reached'
                    : subscription.daily_limit_reached
                      ? '⏳ Daily Limit Reached'
                      : '✨ Free Quota'}
                </span>
                <span className="dc-usage-count">
                  {dailyLimit - dailyUsed}/{dailyLimit} today · {weeklyLimit - weeklyUsed}/{weeklyLimit} week
                </span>
              </div>

              <div className="dc-usage-bar" aria-hidden="true">
                <div
                  className={`dc-usage-bar-fill${subscription.daily_limit_reached ? ' full' : ''}`}
                  style={{ width: `${dailyPct}%` }}
                />
              </div>

              <div className="dc-usage-bar" aria-hidden="true">
                <div
                  className={`dc-usage-bar-fill${subscription.weekly_limit_reached ? ' full' : ''}`}
                  style={{ width: `${weeklyPct}%` }}
                />
              </div>

              <p className="dc-usage-sub">
                {subscription.weekly_limit_reached ? (
                  <>
                    Weekly limit reached. Resets{' '}
                    <strong>{formatResetTime(subscription.weekly_resets_at)}</strong>, or upgrade to DriveCare Pro ($3.99/mo).
                  </>
                ) : subscription.daily_limit_reached ? (
                  <>
                    Daily limit reached (3/3 today). Resets{' '}
                    <strong>{formatResetTime(subscription.daily_resets_at)}</strong> ({subscription.weekly_remaining} weekly remaining), or upgrade anytime.
                  </>
                ) : (
                  `${subscription.daily_remaining} left today (${subscription.weekly_remaining} left this week) before reset or upgrade.`
                )}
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
              <p className="dc-plan-tagline">Essential tracking &amp; daily AI allowance</p>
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
            <li>✓ <strong>3 free AI prompts/day</strong> (up to <strong>10/week</strong>)</li>
            <li>✓ Full AI Chat History access anytime</li>
            <li className="muted">✕ Unlimited AI diagnostics without daily/weekly limits</li>
          </ul>

          <button
            type="button"
            className="dc-plan-btn secondary"
            onClick={() => navigate('/maintenance', { state: { tab: 'diagnostics' } })}
          >
            {subscription.limit_reached
              ? 'Open AI Chat History →'
              : `Try Free AI (${subscription.daily_remaining}/${dailyLimit} Today)`}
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
            <li>✓ No daily (3/day) or weekly (10/week) caps</li>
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
          <span>Reset your daily (3/day) and weekly (10/week) AI prompt counters anytime to re-test the limit flow.</span>
        </div>
        <button
          type="button"
          className="dc-demo-reset-btn"
          onClick={handleResetTrial}
          disabled={busyAction === 'reset'}
        >
          {busyAction === 'reset' ? 'Resetting...' : '↻ Reset Free AI Quota'}
        </button>
      </section>
    </div>
  )
}

export default Pricing
