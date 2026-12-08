/**
 * CRUD routes for the logged-in user's vehicles.
 *
 * **Module name:** server/routes/vehicles  
 * **Programmer(s):** Daniel Ray  
 * **Date:** 2026-10-14 (last updated 2026-12-07)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `GET /api/vehicles` -> `{ vehicles }`: your primary car first (marked `is_primary`), then newest first.
 * - `PUT /api/vehicles/:id/primary` -> makes that car your primary one (saved as `users.primary_vehicle_id`).
 * - `POST /api/vehicles`: input `{ make, model, year, vin?, current_mileage?, photo? }`; output the new
 *   vehicle.
 * - `GET|PATCH|DELETE /api/vehicles/:id`: read, update or delete one vehicle.
 * - `POST /api/vehicles/photo-upload` -> Cloudinary upload signature.
 *
 * **Important data structures:**
 *
 * `vehicles` table row.
 *
 * **Algorithm / design choice:**
 *
 * Every query filters on `user_id` from the token, so users can only touch their own vehicles. With no primary
 * chosen (or after it's deleted, when the database clears it), the newest car counts as primary.
 *
 * @module server/routes/vehicles
 * @author Daniel Ray
 * @since 2026-10-14 (last updated 2026-12-07)
 */
const express = require('express');
const pool = require('../db');
const { HttpError, orNull, requireFields, buildUpdate, checkId } = require('../helpers');
const { photoUploadParams, requirePhotoUrl } = require('../cloudinary');

const router = express.Router();
router.param('id', checkId);

// Every query filters on user_id from the token, so users can only touch their own vehicles

// List the logged-in user's vehicles: the primary one first, then newest first. The first car is marked
// is_primary, so with no primary chosen the newest car counts as primary
router.get('/vehicles', async (req, res) => {
  const result = await pool.query(
    `SELECT v.* FROM vehicles v JOIN users u ON u.id = v.user_id
     WHERE v.user_id = $1
     ORDER BY (v.id = u.primary_vehicle_id) IS TRUE DESC, v.created_at DESC, v.id DESC`,
    [req.user.id]
  );
  const vehicles = result.rows.map((vehicle, index) => ({ ...vehicle, is_primary: index === 0 }));
  res.json({ success: true, vehicles });
});

// Make one of your cars the primary one (shown first on the homepage and picked first on the maintenance page)
router.put('/vehicles/:id/primary', async (req, res) => {
  const result = await pool.query(
    `UPDATE users SET primary_vehicle_id = v.id
     FROM vehicles v
     WHERE users.id = $1 AND v.id = $2 AND v.user_id = $1
     RETURNING v.id`,
    [req.user.id, req.params.id]
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Vehicle not found.');
  res.json({ success: true, primary_vehicle_id: result.rows[0].id });
});

// Signature for uploading a vehicle photo to Cloudinary. The browser uploads the file itself, then saves
// the returned link as the vehicle's photo (POST or PATCH below)
router.post('/vehicles/photo-upload', async (req, res) => {
  res.json({ success: true, upload: photoUploadParams('vehicle') });
});

// Add a vehicle. Expects { make, model, year } and optionally { vin, current_mileage, photo }
router.post('/vehicles', async (req, res) => {
  const { make, model, year, vin, current_mileage, photo } = req.body;
  requireFields(req.body, ['make', 'model', 'year']);
  requirePhotoUrl(photo);

  const result = await pool.query(
    `INSERT INTO vehicles (user_id, make, model, year, vin, current_mileage, photo)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [req.user.id, make, model, year, orNull(vin), orNull(current_mileage), orNull(photo)]
  );
  res.status(201).json({ success: true, vehicle: result.rows[0] });
});

// Get one vehicle
router.get('/vehicles/:id', async (req, res) => {
  const result = await pool.query('SELECT * FROM vehicles WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  if (result.rows.length === 0) throw new HttpError(404, 'Vehicle not found.');
  res.json({ success: true, vehicle: result.rows[0] });
});

// Update any of a vehicle's fields. { photo: null } removes the photo
router.patch('/vehicles/:id', async (req, res) => {
  requirePhotoUrl(req.body.photo);
  const { sets, values } = buildUpdate(req.body, ['make', 'model', 'year', 'vin', 'current_mileage', 'photo'], ['make', 'model', 'year']);

  const result = await pool.query(
    `UPDATE vehicles SET ${sets} WHERE id = $${values.length + 1} AND user_id = $${values.length + 2} RETURNING *`,
    [...values, req.params.id, req.user.id]
  );
  if (result.rows.length === 0) throw new HttpError(404, 'Vehicle not found.');
  res.json({ success: true, vehicle: result.rows[0] });
});

// Delete a vehicle (the database also deletes its maintenance records and reminders)
router.delete('/vehicles/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM vehicles WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.user.id]);
  if (result.rows.length === 0) throw new HttpError(404, 'Vehicle not found.');
  res.json({ success: true, message: 'Vehicle deleted.' });
});

module.exports = router;
