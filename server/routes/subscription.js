const express = require('express');
const {
  getSubscription,
  upgradeToPro,
  cancelPro,
  resetTrial,
} = require('../subscriptionStore');

const router = express.Router();

// Get the logged-in user's AI subscription & free prompt quota
router.get('/subscription', (req, res) => {
  res.json({ success: true, subscription: getSubscription(req.user.id) });
});

// Upgrade the logged-in user to DriveCare Pro ($3.99/mo)
router.post('/subscription/upgrade', (req, res) => {
  const rawDigits = String(req.body.card_number || '').replace(/\D/g, '');
  const cardLast4 = rawDigits.length >= 4 ? rawDigits.slice(-4) : '4242';
  const cardholderName = String(req.body.cardholder_name || '').trim();

  const subscription = upgradeToPro(req.user.id, { cardLast4, cardholderName });
  res.json({
    success: true,
    message: 'Welcome to DriveCare Pro! Unlimited AI diagnostics unlocked.',
    subscription,
  });
});

// Cancel Pro subscription (reverts to Free tier)
router.post('/subscription/cancel', (req, res) => {
  const subscription = cancelPro(req.user.id);
  res.json({
    success: true,
    message: 'Your DriveCare Pro subscription has been cancelled.',
    subscription,
  });
});

// Reset the free AI quota (3/day, 10/week) for local demo/testing
router.post('/subscription/reset-trial', (req, res) => {
  const subscription = resetTrial(req.user.id);
  res.json({
    success: true,
    message: 'Free AI quota reset (3/day, 10/week).',
    subscription,
  });
});

module.exports = router;
