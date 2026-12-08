/**
 * Button that deletes one of the user's vehicles, after asking for confirmation.
 *
 * **Module name:** client/Components/DeleteVehicleButton
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `DeleteVehicleButton({ vehicle, onDeleted, className })`: asks the user to confirm, sends DELETE
 *   `/api/vehicles/:id`, then calls `onDeleted(vehicle.id)` so the page can drop the car from its lists.
 *
 * **Algorithm / design choice:**
 *
 * The database deletes the car's maintenance records with it (ON DELETE CASCADE), so the confirmation says so.
 * Community posts that tagged the car are kept and just lose the tag.
 *
 * @module client/Components/DeleteVehicleButton
 * @author Daniel Ray
 * @since 2026-12-07
 */
import { useState } from "react"
import { authFetch } from "../auth.js"

import "../Styles/deleteVehicle.css"

function DeleteVehicleButton({ vehicle, onDeleted, className = "" }) {
  const [deleting, setDeleting] = useState(false)

  const name = `${vehicle.year} ${vehicle.make} ${vehicle.model}`

  const handleDelete = async (event) => {
    // The button can sit inside a clickable card, so the card shouldn't react too
    event.stopPropagation()

    const confirmed = window.confirm(
      `Delete your ${name}?\n\nIts maintenance records will be deleted too. This can't be undone.`
    )
    if (!confirmed) return

    setDeleting(true)
    try {
      await authFetch(`/api/vehicles/${vehicle.id}`, { method: "DELETE" })
      onDeleted(vehicle.id)
    } catch (err) {
      window.alert(`Could not delete the ${name}: ${err.message === "Failed to fetch" ? "can't reach the server" : err.message}`)
      setDeleting(false)
    }
  }

  return (
    <button
      type="button"
      className={`delete-vehicle-button ${className}`}
      onClick={handleDelete}
      disabled={deleting}
      aria-label={`Delete ${name}`}
    >
      {deleting ? "Deleting..." : "Delete vehicle"}
    </button>
  )
}

export default DeleteVehicleButton
