/**
 * The shared subscription context, its default values and a helper for showing reset times.
 *
 * **Module name:** client/subscriptionContext  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-30 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `useSubscription()` -> the current plan and actions from `SubscriptionProvider`.
 * - `formatResetTime(isoString)` -> when a limit resets, as a countdown and a day, e.g. "in 2h 15m (Today at
 *   6:00 PM)", or "soon" when unknown.
 *
 * **Important data structures:**
 *
 * `DEFAULT_SUBSCRIPTION`: a free plan with 3 prompts a day and 10 a week, used until the server answers.
 *
 * @module client/subscriptionContext
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-30 (last updated 2026-12-02)
 */
import { createContext, useContext } from 'react'

export const DAILY_PROMPT_LIMIT = 3
export const WEEKLY_PROMPT_LIMIT = 10
export const FREE_PROMPT_LIMIT = DAILY_PROMPT_LIMIT
export const PRO_PRICE_MONTHLY = 3.99

export const DEFAULT_SUBSCRIPTION = {
  plan: 'free',
  is_pro: false,
  price_monthly: PRO_PRICE_MONTHLY,
  currency: 'USD',
  daily_limit: DAILY_PROMPT_LIMIT,
  weekly_limit: WEEKLY_PROMPT_LIMIT,
  daily_used: 0,
  weekly_used: 0,
  daily_remaining: DAILY_PROMPT_LIMIT,
  weekly_remaining: WEEKLY_PROMPT_LIMIT,
  daily_limit_reached: false,
  weekly_limit_reached: false,
  limit_reached: false,
  limit_reason: null,
  daily_resets_at: null,
  weekly_resets_at: null,
  next_reset_at: null,
  free_limit: DAILY_PROMPT_LIMIT,
  prompts_used: 0,
  prompts_remaining: DAILY_PROMPT_LIMIT,
  subscribed_at: null,
  renews_at: null,
  card_last4: null,
}

export function formatResetTime(isoString) {
  if (!isoString) return 'soon'
  const targetMs = Date.parse(isoString)
  if (!Number.isFinite(targetMs)) return 'soon'

  const diffMs = targetMs - Date.now()
  if (diffMs <= 0) return 'shortly'

  const totalMins = Math.ceil(diffMs / 60_000)
  let countdown
  if (totalMins < 60) {
    countdown = `${totalMins}m`
  } else if (totalMins < 24 * 60) {
    const hours = Math.floor(totalMins / 60)
    const mins = totalMins % 60
    countdown = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`
  } else {
    const days = Math.floor(totalMins / (24 * 60))
    const remHours = Math.floor((totalMins % (24 * 60)) / 60)
    countdown = remHours > 0 ? `${days}d ${remHours}h` : `${days}d`
  }

  const targetDate = new Date(targetMs)
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)

  const timeLabel = targetDate.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })

  let dayLabel
  if (targetDate.toDateString() === now.toDateString()) {
    dayLabel = `Today at ${timeLabel}`
  } else if (targetDate.toDateString() === tomorrow.toDateString()) {
    dayLabel = `Tomorrow at ${timeLabel}`
  } else {
    const dateLabel = targetDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    dayLabel = `${dateLabel} at ${timeLabel}`
  }

  return `in ${countdown} (${dayLabel})`
}

export const SubscriptionContext = createContext({
  subscription: DEFAULT_SUBSCRIPTION,
  loading: false,
  upgradeModalOpen: false,
  upgradeSource: '',
  openUpgradeModal: () => {},
  closeUpgradeModal: () => {},
  refreshSubscription: async () => DEFAULT_SUBSCRIPTION,
  syncSubscription: () => {},
  upgradeToPro: async () => DEFAULT_SUBSCRIPTION,
  cancelSubscription: async () => DEFAULT_SUBSCRIPTION,
  resetTrial: async () => DEFAULT_SUBSCRIPTION,
})

export const useSubscription = () => useContext(SubscriptionContext)
