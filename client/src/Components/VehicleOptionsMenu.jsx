/**
 * "•••" menu on a vehicle with Edit, Make primary, Add/Change photo and Delete. Edit opens a form for the car's details; Delete
 * asks for confirmation first.
 *
 * **Module name:** client/Components/VehicleOptionsMenu
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `VehicleOptionsMenu({ vehicle, onUpdated, onDeleted, onMadePrimary, showPhotoOption, className })`: the •••
 *   button and its menu. Calls `onUpdated(updatedVehicle)` after an edit or photo is saved and `onDeleted(vehicle.id)` after a
 *   delete. `showPhotoOption={false}` hides Add/Change photo where the page already has its own photo button.
 * - `saveEdit(event)`: checks the form, then PATCHes `{ year, make, model, current_mileage, vin }` to
 *   `/api/vehicles/:id`.
 * - `makePrimary()`: PUT `/api/vehicles/:id/primary`, then calls `onMadePrimary(vehicle.id)`. Hidden for the car
 *   that is already primary.
 * - `choosePhoto(event)`: uploads the chosen photo to Cloudinary, then PATCHes it as the vehicle's `photo`.
 * - `deleteVehicle()`: asks for confirmation, then sends DELETE `/api/vehicles/:id`.
 *
 * **Important data structures:**
 *
 * `form` state `{ year, make, model, mileage, vin }` while editing.
 *
 * **Algorithm / design choice:**
 *
 * The database deletes a car's maintenance records with it (ON DELETE CASCADE), so the confirmation says so.
 * The server checks the same rules as the form (year range, no negative mileage, unique VIN) and its message is
 * shown if it refuses. The edit form is drawn on <body> (a React portal), so the page it's opened from can't
 * restyle it.
 *
 * @module client/Components/VehicleOptionsMenu
 * @author Daniel Ray
 * @since 2026-12-07
 */
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { authFetch } from "../auth.js"
import { uploadVehiclePhoto } from "../cloudinary.js"

import "../Styles/vehicleOptions.css"

const vehicleName = (vehicle) => `${vehicle.year} ${vehicle.make} ${vehicle.model}`

const toForm = (vehicle) => ({
  year: String(vehicle.year ?? ""),
  make: vehicle.make ?? "",
  model: vehicle.model ?? "",
  mileage: vehicle.current_mileage == null ? "" : String(vehicle.current_mileage),
  vin: vehicle.vin ?? "",
})

const readableError = (err) => (err.message === "Failed to fetch" ? "Can't reach the server." : err.message)

function VehicleOptionsMenu({ vehicle, onUpdated, onDeleted, onMadePrimary, showPhotoOption = true, className = "" }) {
  const wrapperRef = useRef(null)
  const photoInputRef = useRef(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [form, setForm] = useState(null) // the edit form, while it's open
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  // Close the menu when clicking anywhere else, or with Escape (which also closes the edit form)
  useEffect(() => {
    if (!menuOpen && !form) return
    const onPointerDown = (event) => {
      if (menuOpen && !wrapperRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return
      setMenuOpen(false)
      if (!busy) setForm(null)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen, form, busy])

  // The menu can sit inside a clickable card, so clicks on it shouldn't reach the card
  const stop = (event) => event.stopPropagation()

  const startEdit = () => {
    setMenuOpen(false)
    setError("")
    setForm(toForm(vehicle))
  }

  const updateField = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  const saveEdit = async (event) => {
    event.preventDefault()
    const year = Number(form.year)
    const mileage = form.mileage.trim() === "" ? null : Number(form.mileage)

    if (!form.make.trim() || !form.model.trim()) return setError("Make and model are required.")
    if (!Number.isInteger(year) || year < 1900 || year > 2100) return setError("Year must be between 1900 and 2100.")
    if (mileage !== null && (!Number.isInteger(mileage) || mileage < 0)) {
      return setError("Mileage must be a whole number, 0 or more.")
    }
    if (form.vin.trim().length > 17) return setError("A VIN is at most 17 characters.")

    setBusy(true)
    setError("")
    try {
      const data = await authFetch(`/api/vehicles/${vehicle.id}`, {
        method: "PATCH",
        body: {
          year,
          make: form.make.trim(),
          model: form.model.trim(),
          current_mileage: mileage,
          vin: form.vin.trim() ? form.vin.trim().toUpperCase() : null,
        },
      })
      onUpdated(data.vehicle)
      setForm(null)
    } catch (err) {
      setError(readableError(err))
    } finally {
      setBusy(false)
    }
  }

  const makePrimary = async () => {
    setMenuOpen(false)
    setBusy(true)
    try {
      await authFetch(`/api/vehicles/${vehicle.id}/primary`, { method: "PUT" })
      onMadePrimary(vehicle.id)
    } catch (err) {
      window.alert(`Could not make the ${vehicleName(vehicle)} your primary car: ${readableError(err)}`)
    } finally {
      setBusy(false)
    }
  }

  const choosePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = "" // so choosing the same file again still works
    if (!file) return

    setBusy(true)
    try {
      const photo = await uploadVehiclePhoto(file)
      const data = await authFetch(`/api/vehicles/${vehicle.id}`, { method: "PATCH", body: { photo } })
      onUpdated(data.vehicle)
    } catch (err) {
      window.alert(`Could not save the photo: ${readableError(err)}`)
    } finally {
      setBusy(false)
    }
  }

  const deleteVehicle = async () => {
    setMenuOpen(false)
    const confirmed = window.confirm(
      `Delete your ${vehicleName(vehicle)}?\n\nIts maintenance records will be deleted too. This can't be undone.`
    )
    if (!confirmed) return

    setBusy(true)
    try {
      await authFetch(`/api/vehicles/${vehicle.id}`, { method: "DELETE" })
      onDeleted(vehicle.id)
    } catch (err) {
      window.alert(`Could not delete the ${vehicleName(vehicle)}: ${readableError(err)}`)
      setBusy(false)
    }
  }

  return (
    <div className={`vehicle-options ${className}`} ref={wrapperRef} onClick={stop}>
      <button
        type="button"
        className="vehicle-options-button"
        aria-label={`Options for ${vehicleName(vehicle)}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        disabled={busy}
        onClick={() => setMenuOpen((open) => !open)}
      >
        {busy ? "…" : "•••"}
      </button>

      <input ref={photoInputRef} type="file" accept="image/*" hidden onChange={choosePhoto} />

      {menuOpen && (
        <div className="vehicle-options-menu" role="menu">
          <button type="button" role="menuitem" onClick={startEdit}>
            ✏️ Edit vehicle
          </button>
          {onMadePrimary && !vehicle.is_primary && (
            <button type="button" role="menuitem" onClick={makePrimary}>
              ⭐ Make primary
            </button>
          )}
          {showPhotoOption && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false)
                photoInputRef.current?.click()
              }}
            >
              📷 {vehicle.photo ? "Change photo" : "Add photo"}
            </button>
          )}
          <button type="button" role="menuitem" className="danger" onClick={deleteVehicle}>
            🗑 Delete vehicle
          </button>
        </div>
      )}

      {form && createPortal(
        <div className="vehicle-edit-backdrop" onClick={() => !busy && setForm(null)}>
          <form
            className="vehicle-edit-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`vehicle-edit-title-${vehicle.id}`}
            onClick={stop}
            onSubmit={saveEdit}
          >
            <h3 id={`vehicle-edit-title-${vehicle.id}`}>Edit vehicle</h3>

            <div className="vehicle-edit-grid">
              <label>
                <span>Year</span>
                <input name="year" type="number" min="1900" max="2100" value={form.year} onChange={updateField} required />
              </label>
              <label>
                <span>Make</span>
                <input name="make" type="text" value={form.make} onChange={updateField} required />
              </label>
              <label>
                <span>Model</span>
                <input name="model" type="text" value={form.model} onChange={updateField} required />
              </label>
              <label>
                <span>Current mileage</span>
                <input name="mileage" type="number" min="0" step="1" value={form.mileage} onChange={updateField} />
              </label>
              <label className="full">
                <span>VIN (optional)</span>
                <input name="vin" type="text" maxLength={17} value={form.vin} onChange={updateField} />
              </label>
            </div>

            {error && <p className="vehicle-edit-error" role="alert">{error}</p>}

            <div className="vehicle-edit-actions">
              <button type="button" className="cancel" disabled={busy} onClick={() => setForm(null)}>
                Cancel
              </button>
              <button type="submit" className="save" disabled={busy}>
                {busy ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}
    </div>
  )
}

export default VehicleOptionsMenu
