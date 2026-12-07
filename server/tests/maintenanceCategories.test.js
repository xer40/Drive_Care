/**
 * Unit tests for server/maintenanceCategories.js.
 *
 * **Module name:** server/tests/maintenanceCategories.test  
 * **Programmer(s):** Daniel Ray  
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - Checks that service names land in the right category, that the more specific category wins (e.g. "Oil
 *   change and filter" is Oil & Fluids), that matching ignores case, and that blank or unknown names fall
 *   back to Other.
 *
 * **Algorithm / design choice:**
 *
 * Node's built-in test runner (`node --test`).
 *
 * @module server/tests/maintenanceCategories.test
 * @author Daniel Ray
 * @since 2026-12-07
 */
// Unit tests for server/maintenanceCategories.js (run with: node --test)
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { categorize, withCategory, CATEGORY_NAMES } = require('../maintenanceCategories');

test('categorize: brake service is Brakes', () => {
  assert.equal(categorize('Front brake pads').name, 'Brakes');
});

test('categorize: tire rotation is Tires', () => {
  assert.equal(categorize('Tire rotation').name, 'Tires');
});

test('categorize: "Oil change and filter" is Oil & Fluids, not Filters (order matters)', () => {
  assert.equal(categorize('Oil change and filter').name, 'Oil & Fluids');
});

test('categorize: cabin air filter is Filters', () => {
  assert.equal(categorize('Cabin air filter').name, 'Filters');
});

test('categorize: "Check engine light" is Engine, not Electrical (order matters)', () => {
  assert.equal(categorize('Check engine light').name, 'Engine');
});

test('categorize: battery replacement is Electrical', () => {
  assert.equal(categorize('Battery replacement').name, 'Electrical');
});

test('categorize: matching ignores upper/lower case', () => {
  assert.equal(categorize('BRAKE FLUID').name, 'Brakes');
});

test('categorize: unknown service falls back to Other', () => {
  assert.deepEqual(categorize('Car wash'), { name: 'Other', icon: '🔧' });
});

test('categorize: empty, null and undefined fall back to Other', () => {
  for (const input of ['', null, undefined]) assert.equal(categorize(input).name, 'Other');
});

test('withCategory: adds category fields and keeps the original record', () => {
  const record = { id: 7, service_type: 'Coolant flush', cost: 89.5 };
  assert.deepEqual(withCategory(record), { ...record, category: 'Oil & Fluids', category_icon: '🛢️' });
});

test('CATEGORY_NAMES: fixed order ending with Other', () => {
  assert.deepEqual(CATEGORY_NAMES, ['Brakes', 'Tires', 'Oil & Fluids', 'Filters', 'Engine', 'Electrical', 'Other']);
});
