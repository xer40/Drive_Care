/**
 * Tracks each user's AI plan (free or Pro) and when they used their AI prompts, to enforce the free limit
 *   of 3 prompts a day and 10 a week.
 *
 * **Module name:** server/subscriptionStore  
 * **Programmer(s):** Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-11-30 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `getSubscription(userId)` -> plan, prompts used and remaining today and this week, and when they
 *   reset.
 * - `canUseAi(userId)` -> `{ allowed, subscription }`; Pro users are always allowed.
 * - `incrementPromptUsage(userId)` -> records one prompt (called after the AI answers) and returns the new
 *   counts.
 * - `upgradeToPro(userId, card)`, `cancelPro(userId)`, `resetTrial(userId)` -> the updated plan.
 * - `readStore()` / `writeStore(store)` (private): read and save `server/data/subscriptions.json`.
 *
 * **Important data structures:**
 *
 * Object mapping user id -> `{ plan, promptTimestamps[], subscribedAt, renewsAt, cardLast4 }`, saved as
 *   JSON.
 *
 * **Algorithm / design choice:**
 *
 * Sliding windows: each prompt's time is stored, and the daily and weekly counts are the timestamps from
 *   the last 24 hours and 7 days, so limits free up gradually instead of all at midnight.
 *
 * @module server/subscriptionStore
 * @author Shafayat Ahmed Khan Chowdhury
 * @since 2026-11-30 (last updated 2026-12-02)
 */
const fs = require('fs');
const path = require('path');

const DAILY_PROMPT_LIMIT = 3;
const WEEKLY_PROMPT_LIMIT = 10;
const FREE_PROMPT_LIMIT = DAILY_PROMPT_LIMIT;
const PRO_PRICE_MONTHLY = 3.99;

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'subscriptions.json');

const DEFAULT_ENTRY = () => ({
  plan: 'free',
  promptTimestamps: [],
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

const pruneWeekTimestamps = (timestamps, now = Date.now()) => {
  if (!Array.isArray(timestamps)) return [];
  return timestamps
    .map((ts) => Date.parse(ts))
    .filter((ms) => Number.isFinite(ms) && now - ms < WEEK_MS)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms).toISOString());
};

const formatSubscription = (entry, now = Date.now()) => {
  const isPro = entry.plan === 'pro';
  const recentWeek = (Array.isArray(entry.promptTimestamps) ? entry.promptTimestamps : [])
    .map((ts) => Date.parse(ts))
    .filter((ms) => Number.isFinite(ms) && now - ms < WEEK_MS)
    .sort((a, b) => a - b);
  const recentDay = recentWeek.filter((ms) => now - ms < DAY_MS);

  const dailyUsed = recentDay.length;
  const weeklyUsed = recentWeek.length;
  const dailyRemaining = isPro ? null : Math.max(0, DAILY_PROMPT_LIMIT - dailyUsed);
  const weeklyRemaining = isPro ? null : Math.max(0, WEEKLY_PROMPT_LIMIT - weeklyUsed);
  const dailyLimitReached = !isPro && dailyUsed >= DAILY_PROMPT_LIMIT;
  const weeklyLimitReached = !isPro && weeklyUsed >= WEEKLY_PROMPT_LIMIT;
  const limitReached = dailyLimitReached || weeklyLimitReached;
  const limitReason = isPro
    ? null
    : weeklyLimitReached
      ? 'weekly'
      : dailyLimitReached
        ? 'daily'
        : null;

  const dailyResetsAt = recentDay.length > 0 ? new Date(recentDay[0] + DAY_MS).toISOString() : null;
  const weeklyResetsAt = recentWeek.length > 0 ? new Date(recentWeek[0] + WEEK_MS).toISOString() : null;
  const nextResetAt = limitReason === 'weekly'
    ? weeklyResetsAt
    : limitReason === 'daily'
      ? dailyResetsAt
      : null;

  return {
    plan: isPro ? 'pro' : 'free',
    is_pro: isPro,
    price_monthly: PRO_PRICE_MONTHLY,
    currency: 'USD',
    daily_limit: DAILY_PROMPT_LIMIT,
    weekly_limit: WEEKLY_PROMPT_LIMIT,
    daily_used: dailyUsed,
    weekly_used: weeklyUsed,
    daily_remaining: dailyRemaining,
    weekly_remaining: weeklyRemaining,
    daily_limit_reached: dailyLimitReached,
    weekly_limit_reached: weeklyLimitReached,
    limit_reached: limitReached,
    limit_reason: limitReason,
    daily_resets_at: dailyResetsAt,
    weekly_resets_at: weeklyResetsAt,
    next_reset_at: nextResetAt,
    free_limit: DAILY_PROMPT_LIMIT,
    prompts_used: dailyUsed,
    prompts_remaining: isPro ? null : Math.min(dailyRemaining, weeklyRemaining),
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
    allowed: subscription.is_pro || (!subscription.daily_limit_reached && !subscription.weekly_limit_reached),
    subscription,
  };
};

const incrementPromptUsage = (userId, timestamp = new Date().toISOString()) => {
  const store = readStore();
  const key = String(userId);
  const entry = getEntry(store, userId);
  const now = Date.now();
  const pruned = pruneWeekTimestamps(entry.promptTimestamps, now);
  pruned.push(new Date(Date.parse(timestamp) || now).toISOString());
  entry.promptTimestamps = pruneWeekTimestamps(pruned, now);
  store[key] = entry;
  writeStore(store);
  return formatSubscription(entry, now);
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
  return formatSubscription(entry, now);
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
  DAILY_PROMPT_LIMIT,
  WEEKLY_PROMPT_LIMIT,
  FREE_PROMPT_LIMIT,
  PRO_PRICE_MONTHLY,
  DAY_MS,
  WEEK_MS,
  formatSubscription,
  getSubscription,
  canUseAi,
  incrementPromptUsage,
  upgradeToPro,
  cancelPro,
  resetTrial,
};
