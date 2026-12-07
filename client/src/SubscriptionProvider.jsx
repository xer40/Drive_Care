/**
 * Keeps the logged-in user's AI plan (free or Pro) and prompt counts up to date for every page, and shows
 *   the upgrade window when asked.
 *
 * **Module name:** client/SubscriptionProvider  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-30
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `SubscriptionProvider({ children })`: loads `/api/subscription` each time the page changes while
 *   logged in and shares it through `SubscriptionContext`.
 * - `refreshSubscription()`, `syncSubscription(next)`: reload or replace the current plan.
 * - `upgradeToPro(card)`, `cancelSubscription()`, `resetTrial()`: call the subscription routes and update
 *   the plan.
 * - `openUpgradeModal(source)`, `closeUpgradeModal()`: show or hide the upgrade window.
 *
 * **Important data structures:**
 *
 * `subscription` object (plan, daily/weekly used and remaining, reset times).
 *
 * **Algorithm / design choice:**
 *
 * React Context (Provider pattern): one component owns the plan and every page reads it with
 *   `useSubscription()`, instead of each page fetching it.
 *
 * @module client/SubscriptionProvider
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-30
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { authFetch, isLoggedIn } from './auth.js'
import { DEFAULT_SUBSCRIPTION, SubscriptionContext } from './subscriptionContext.js'
import UpgradeModal from './Components/UpgradeModal.jsx'

function SubscriptionProvider({ children }) {
  const location = useLocation()
  const [subscription, setSubscription] = useState(DEFAULT_SUBSCRIPTION)
  const [loading, setLoading] = useState(false)
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false)
  const [upgradeSource, setUpgradeSource] = useState('')

  const syncSubscription = useCallback((nextSubscription) => {
    if (!nextSubscription || typeof nextSubscription !== 'object') return
    setSubscription({ ...DEFAULT_SUBSCRIPTION, ...nextSubscription })
  }, [])

  const refreshSubscription = useCallback(async () => {
    if (!isLoggedIn()) {
      setSubscription(DEFAULT_SUBSCRIPTION)
      return DEFAULT_SUBSCRIPTION
    }
    setLoading(true)
    try {
      const data = await authFetch('/api/subscription')
      if (data?.subscription) {
        const merged = { ...DEFAULT_SUBSCRIPTION, ...data.subscription }
        setSubscription(merged)
        return merged
      }
      return DEFAULT_SUBSCRIPTION
    } catch {
      return subscription
    } finally {
      setLoading(false)
    }
  }, [subscription])

  useEffect(() => {
    let ignore = false

    if (!isLoggedIn()) {
      const timer = window.setTimeout(() => {
        if (!ignore) setSubscription(DEFAULT_SUBSCRIPTION)
      }, 0)
      return () => {
        ignore = true
        window.clearTimeout(timer)
      }
    }

    authFetch('/api/subscription')
      .then((data) => {
        if (!ignore && data?.subscription) {
          setSubscription({ ...DEFAULT_SUBSCRIPTION, ...data.subscription })
        }
      })
      .catch(() => {})

    return () => {
      ignore = true
    }
  }, [location.pathname])

  const openUpgradeModal = useCallback((source = 'app') => {
    setUpgradeSource(source)
    setUpgradeModalOpen(true)
  }, [])

  const closeUpgradeModal = useCallback(() => {
    setUpgradeModalOpen(false)
  }, [])

  const upgradeToPro = useCallback(async ({ cardNumber = '', cardholderName = '' } = {}) => {
    const data = await authFetch('/api/subscription/upgrade', {
      method: 'POST',
      body: {
        card_number: cardNumber,
        cardholder_name: cardholderName,
      },
    })
    if (data?.subscription) {
      const merged = { ...DEFAULT_SUBSCRIPTION, ...data.subscription }
      setSubscription(merged)
      return merged
    }
    return subscription
  }, [subscription])

  const cancelSubscription = useCallback(async () => {
    const data = await authFetch('/api/subscription/cancel', {
      method: 'POST',
    })
    if (data?.subscription) {
      const merged = { ...DEFAULT_SUBSCRIPTION, ...data.subscription }
      setSubscription(merged)
      return merged
    }
    return subscription
  }, [subscription])

  const resetTrial = useCallback(async () => {
    const data = await authFetch('/api/subscription/reset-trial', {
      method: 'POST',
    })
    if (data?.subscription) {
      const merged = { ...DEFAULT_SUBSCRIPTION, ...data.subscription }
      setSubscription(merged)
      return merged
    }
    return subscription
  }, [subscription])

  const value = useMemo(() => ({
    subscription,
    loading,
    upgradeModalOpen,
    upgradeSource,
    openUpgradeModal,
    closeUpgradeModal,
    refreshSubscription,
    syncSubscription,
    upgradeToPro,
    cancelSubscription,
    resetTrial,
  }), [
    subscription,
    loading,
    upgradeModalOpen,
    upgradeSource,
    openUpgradeModal,
    closeUpgradeModal,
    refreshSubscription,
    syncSubscription,
    upgradeToPro,
    cancelSubscription,
    resetTrial,
  ])

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
      {upgradeModalOpen && <UpgradeModal />}
    </SubscriptionContext.Provider>
  )
}

export default SubscriptionProvider
