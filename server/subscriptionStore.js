const fs = require('fs');
const path = require('path');

const FREE_PROMPT_LIMIT = 3;
const PRO_PRICE_MONTHLY = 3.99;

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'subscriptions.json');

const DEFAULT_ENTRY = () => ({
  plan: 'free',
  promptsUsed: 0,
  subscribedAt: null,
  renewsAt: null,
  cardLast4: null,
  cardholderName: null,
});

const readStore = () => {
  try {
    if (!fs.existsSync(STORE_PATH)) return {};
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const writeStore = (store) => {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
};

const formatSubscription = (entry) => {
  const isPro = entry.plan === 'pro';
  const promptsUsed = Math.max(0, Number(entry.promptsUsed || 0));
  return {
    plan: isPro ? 'pro' : 'free',
    is_pro: isPro,
    price_monthly: PRO_PRICE_MONTHLY,
    currency: 'USD',
    free_limit: FREE_PROMPT_LIMIT,
    prompts_used: promptsUsed,
    prompts_remaining: isPro ? null : Math.max(0, FREE_PROMPT_LIMIT - promptsUsed),
    limit_reached: !isPro && promptsUsed >= FREE_PROMPT_LIMIT,
    subscribed_at: entry.subscribedAt || null,
    renews_at: entry.renewsAt || null,
    card_last4: entry.cardLast4 || null,
  };
};

const getEntry = (store, userId) => {
  const key = String(userId);
  return { ...DEFAULT_ENTRY(), ...(store[key] || {}) };
};

const getSubscription = (userId) => {
  const store = readStore();
  return formatSubscription(getEntry(store, userId));
};

const canUseAi = (userId) => {
  const subscription = getSubscription(userId);
  return {
    allowed: subscription.is_pro || subscription.prompts_used < FREE_PROMPT_LIMIT,
    subscription,
  };
};

const incrementPromptUsage = (userId) => {
  const store = readStore();
  const key = String(userId);
  const entry = getEntry(store, userId);
  entry.promptsUsed = Math.max(0, Number(entry.promptsUsed || 0)) + 1;
  store[key] = entry;
  writeStore(store);
  return formatSubscription(entry);
};

const upgradeToPro = (userId, { cardLast4 = '4242', cardholderName = '' } = {}) => {
  const store = readStore();
  const key = String(userId);
  const entry = getEntry(store, userId);
  const now = Date.now();
  entry.plan = 'pro';
  entry.subscribedAt = new Date(now).toISOString();
  entry.renewsAt = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  entry.cardLast4 = String(cardLast4 || '4242').slice(-4);
  entry.cardholderName = String(cardholderName || '').trim() || null;
  store[key] = entry;
  writeStore(store);
  return formatSubscription(entry);
};

const cancelPro = (userId) => {
  const store = readStore();
  const key = String(userId);
  const entry = getEntry(store, userId);
  entry.plan = 'free';
  entry.renewsAt = null;
  store[key] = entry;
  writeStore(store);
  return formatSubscription(entry);
};

const resetTrial = (userId) => {
  const store = readStore();
  const key = String(userId);
  const entry = DEFAULT_ENTRY();
  store[key] = entry;
  writeStore(store);
  return formatSubscription(entry);
};

module.exports = {
  FREE_PROMPT_LIMIT,
  PRO_PRICE_MONTHLY,
  getSubscription,
  canUseAi,
  incrementPromptUsage,
  upgradeToPro,
  cancelPro,
  resetTrial,
};
