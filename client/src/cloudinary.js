/**
 * Uploads car and post photos from the browser straight to Cloudinary and builds resized image links.
 *
 * **Module name:** client/cloudinary  
 * **Programmer(s):** Daniel Ray  
 * **Date:** 2026-10-28
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `checkPhotoFile(file)` -> error message string, or '' if the file is an allowed image under the size
 *   limit.
 * - `uploadVehiclePhoto(file)`, `uploadPostPhoto(file)` -> Promise of the uploaded image URL (asks the
 *   backend for a signature first).
 * - `sizedPhoto(url, width, height)` -> URL of a cropped copy; `framedPhoto(url, width, height)` -> the same,
 *   but photos smaller than that size are never enlarged.
 *
 * **Algorithm / design choice:**
 *
 * Signed direct upload: the server signs, the browser uploads. Resizing is done by Cloudinary URL
 * transformations so pages never download full-size photos.
 *
 * @module client/cloudinary
 * @author Daniel Ray
 * @since 2026-10-28
 */
import { authFetch } from './auth.js'

// Photos (cars and community posts) go straight from the browser to Cloudinary. The backend first gives us a
// one-time signature, so only logged-in users can upload and the API secret stays on the server.
// After uploading, save the returned link: a vehicle's `photo`, or a post's `image_url`.

const MAX_BYTES = 10 * 1024 * 1024

// Checks a chosen file before uploading. Returns an error message, or '' if it's fine
export const checkPhotoFile = (file) => {
  if (!file.type.startsWith('image/')) return 'Please choose an image file.'
  if (file.size > MAX_BYTES) return 'Photos must be 10 MB or smaller.'
  return ''
}

// Uploads an image file using a signature from `signaturePath` and returns its Cloudinary link.
// Throws an Error with a readable message on failure
const uploadPhoto = async (file, signaturePath) => {
  const problem = checkPhotoFile(file)
  if (problem) throw new Error(problem)

  const { upload } = await authFetch(signaturePath, { method: 'POST' })

  // These fields must match exactly what the server signed
  const form = new FormData()
  form.append('file', file)
  form.append('api_key', upload.api_key)
  form.append('timestamp', upload.timestamp)
  form.append('signature', upload.signature)
  form.append('folder', upload.folder)
  form.append('transformation', upload.transformation)

  const response = await fetch(upload.upload_url, { method: 'POST', body: form })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error?.message || 'Photo upload failed. Please try again.')

  return data.secure_url
}

export const uploadVehiclePhoto = (file) => uploadPhoto(file, '/api/vehicles/photo-upload')

export const uploadPostPhoto = (file) => uploadPhoto(file, '/api/posts/photo-upload')

// Like sizedPhoto, but never enlarges: photos smaller than width x height come back at their original size,
// so the page can show them as they are instead of blown up and blurry
export const framedPhoto = (url, width, height) => {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url
  return url.replace('/image/upload/', `/image/upload/c_lfill,g_auto,w_${width},h_${height},f_auto,q_auto/`)
}

// Asks Cloudinary for a copy cropped to the size it's shown at, in the best format for the browser,
// so pages don't download full-size photos. Links that aren't from Cloudinary are returned unchanged
export const sizedPhoto = (url, width, height) => {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/image/upload/')) return url
  return url.replace('/image/upload/', `/image/upload/c_fill,g_auto,w_${width},h_${height},f_auto,q_auto/`)
}
