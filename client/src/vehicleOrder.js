/**
 * Keeps a page's list of vehicles in the same order the server sends: the primary car first, then newest first.
 *
 * **Module name:** client/vehicleOrder
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `withPrimary(vehicles, primaryId)` -> a new list with that car first and marked `is_primary`, the rest newest
 *   first. With no `primaryId` (e.g. after the primary car was deleted) the newest car becomes primary, as on
 *   the server.
 *
 * @module client/vehicleOrder
 * @author Daniel Ray
 * @since 2026-12-07
 */

const newestFirst = (a, b) => (b.created_at || '').localeCompare(a.created_at || '') || b.id - a.id

export const withPrimary = (vehicles, primaryId = null) => {
  const primary = vehicles.find((vehicle) => vehicle.id === primaryId)
  const rest = vehicles.filter((vehicle) => vehicle !== primary).sort(newestFirst)
  return (primary ? [primary, ...rest] : rest).map((vehicle, index) => ({ ...vehicle, is_primary: index === 0 }))
}
