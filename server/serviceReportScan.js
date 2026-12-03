/**
 * Reads a mechanic's service report (PDF or photo) with Gemini and turns it into draft maintenance records,
 * one per service performed.
 *
 * **Module name:** server/serviceReportScan
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-11-16
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `scanServiceReport(fileBuffer, mimeType, today)` -> `{ service_date, mileage, service_location,
 *   services: [{ service_type, cost, category, category_icon }], fees_and_tax }`. Nothing is saved; the
 *   user reviews the draft first.
 * - `cleanScan(raw, today)` -> the same shape, from Gemini's raw answer with every value checked.
 * - `SCAN_FILE_TYPES`: the file types Gemini can read.
 *
 * **Important data structures:**
 *
 * `SCAN_SCHEMA`: the JSON shape Gemini must answer in.
 *
 * **Algorithm / design choice:**
 *
 * Gemini is asked for structured JSON (a response schema) instead of free text, so no text parsing is
 * needed. Its answer is still treated as untrusted: dates, mileage and costs are range-checked and anything
 * invalid becomes empty for the user to fill in. Tax and shop fees are split across the services in
 * proportion to their cost, so the records add up to what was paid.
 *
 * @module server/serviceReportScan
 * @author Daniel Ray
 * @since 2026-11-16
 */
const { Type } = require('@google/genai');
const { ai, MODEL, withRetry } = require('./gemini');
const { HttpError } = require('./helpers');
const { withCategory } = require('./maintenanceCategories');

// The file types Gemini can read
const SCAN_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

const INSTRUCTIONS = `This file should be a car repair invoice, receipt or service report from a mechanic or shop.
Read it and fill in the JSON fields:
- is_service_report: false if this is not a vehicle service document.
- service_location: the shop or business name only (no address).
- service_date: the date the work was done, as YYYY-MM-DD.
- mileage: the odometer reading (mileage in or out), as a whole number.
- services: one entry per separate service performed, e.g. "Oil change", "Tire rotation", "Front brake pads".
  Combine each service's parts and labor into one entry with its total cost. Do not list parts, labor,
  inspections that were free, or recommendations for future work as their own entries.
  Use short, plain names a car owner would recognise.
- fees_and_tax: tax, shop supplies, disposal and other fees not tied to one service, minus any discount or
  coupon not tied to one service. Negative if discounts are larger.
Use null for anything the document does not show. Never guess numbers.`;

const SCAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    is_service_report: { type: Type.BOOLEAN },
    service_location: { type: Type.STRING, nullable: true },
    service_date: { type: Type.STRING, nullable: true },
    mileage: { type: Type.INTEGER, nullable: true },
    services: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          service_type: { type: Type.STRING },
          cost: { type: Type.NUMBER, nullable: true },
        },
        required: ['service_type', 'cost'],
      },
    },
    fees_and_tax: { type: Type.NUMBER, nullable: true },
  },
  required: ['is_service_report', 'service_location', 'service_date', 'mileage', 'services', 'fees_and_tax'],
};

const MAX_SERVICES = 30;
const MAX_NAME_LENGTH = 100;

const toCents = (amount) => Math.round(amount * 100) / 100;
const isAmount = (value) => typeof value === 'number' && Number.isFinite(value);
const cleanText = (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, MAX_NAME_LENGTH) : null);

// Spreads fees over the services with a cost, in proportion to that cost. Rounding leftovers go on the last one
const spreadFees = (services, fees) => {
  const priced = services.filter((s) => s.cost !== null);
  const subtotal = priced.reduce((total, s) => total + s.cost, 0);
  if (!fees || subtotal <= 0) return 0;

  let added = 0;
  priced.forEach((service, i) => {
    const share = i === priced.length - 1 ? toCents(fees - added) : toCents((fees * service.cost) / subtotal);
    service.cost = Math.max(0, toCents(service.cost + share));
    added = toCents(added + share);
  });
  return toCents(fees);
};

// Gemini's answer is untrusted: anything missing or out of range becomes null for the user to fill in
const cleanScan = (raw, today) => {
  const services = (Array.isArray(raw?.services) ? raw.services : [])
    .map((s) => ({
      service_type: cleanText(s?.service_type),
      cost: isAmount(s?.cost) && s.cost >= 0 ? toCents(s.cost) : null,
    }))
    .filter((s) => s.service_type)
    .slice(0, MAX_SERVICES);

  if (raw?.is_service_report === false || services.length === 0) {
    throw new HttpError(422, "Couldn't find any services in that file. Try a clearer photo of the whole report.");
  }

  // A real calendar date that isn't in the future
  const date = typeof raw.service_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.service_date)
    && !Number.isNaN(Date.parse(raw.service_date)) && raw.service_date <= today ? raw.service_date : null;

  const mileage = isAmount(raw.mileage) && raw.mileage >= 0 && raw.mileage < 2000000 ? Math.round(raw.mileage) : null;
  const fees = spreadFees(services, isAmount(raw.fees_and_tax) ? raw.fees_and_tax : 0);

  return {
    service_date: date,
    mileage,
    service_location: cleanText(raw.service_location),
    // Each service gets its category (Brakes, Tires, ...) the same way saved records do
    services: services.map((s) => {
      const { category, category_icon } = withCategory(s);
      return { ...s, category, category_icon };
    }),
    fees_and_tax: fees,
  };
};

const scanServiceReport = async (fileBuffer, mimeType, today) => {
  let response;
  try {
    response = await withRetry(() => ai.models.generateContent({
      model: MODEL,
      contents: [{
        role: 'user',
        parts: [{ inlineData: { mimeType, data: fileBuffer.toString('base64') } }, { text: INSTRUCTIONS }],
      }],
      config: {
        // Reading a document should give the same answer every time, so no creativity
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: SCAN_SCHEMA,
      },
    }));
  } catch (err) {
    console.error('❌ Service report scan failed:', err.status, err.message);
    throw new HttpError(502, 'The AI could not read that file right now. Please try again in a moment.');
  }

  let raw;
  try {
    raw = JSON.parse(response.text);
  } catch {
    throw new HttpError(502, 'The AI gave an unreadable answer. Please try again.');
  }
  return cleanScan(raw, today);
};

module.exports = { scanServiceReport, cleanScan, SCAN_FILE_TYPES };
