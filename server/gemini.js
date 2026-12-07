/**
 * Shared Google Gemini client, used by the AI chatbot and the service report scanner.
 *
 * **Module name:** server/gemini
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-11-16
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `ai`: the Gemini client (`ai.models.generateContent(...)`).
 * - `MODEL`: the model name, from `GEMINI_MODEL` in .env.
 * - `withRetry(request, attempts)`: re-runs a Gemini call on temporary errors (`TEMPORARY_ERROR_CODES`: 429/500/503/504).
 *
 * **Algorithm / design choice:**
 *
 * Retry uses linear backoff (1 s, 2 s) because Gemini's busy errors usually clear within seconds.
 *
 * @module server/gemini
 * @author Daniel Ray
 * @since 2026-11-16
 */
// Import the official Google Gen AI SDK
const { GoogleGenAI } = require('@google/genai');

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// gemini-2.5-flash is no longer offered to new API keys. Set GEMINI_MODEL in .env to use a different model
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

// Google sometimes answers "busy" or "unavailable" for a moment. Those errors are retried; others are not
const TEMPORARY_ERROR_CODES = [429, 500, 503, 504];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withRetry = async (request, attempts = 3) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (err) {
      if (attempt >= attempts || !TEMPORARY_ERROR_CODES.includes(err.status)) throw err;
      console.warn(`⚠️ Gemini returned ${err.status}, retrying (attempt ${attempt + 1} of ${attempts})`);
      await sleep(1000 * attempt);
    }
  }
};

module.exports = { ai, MODEL, withRetry, TEMPORARY_ERROR_CODES };
