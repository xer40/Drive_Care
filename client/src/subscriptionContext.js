import { createContext, useContext } from 'react'

export const FREE_PROMPT_LIMIT = 3
export const PRO_PRICE_MONTHLY = 3.99

export const DEFAULT_SUBSCRIPTION = {
  plan: 'free',
  is_pro: false,
  price_monthly: PRO_PRICE_MONTHLY,
  currency: 'USD',
  free_limit: FREE_PROMPT_LIMIT,
  prompts_used: 0,
  prompts_remaining: FREE_PROMPT_LIMIT,
  limit_reached: false,
  subscribed_at: null,
  renews_at: null,
  card_last4: null,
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
