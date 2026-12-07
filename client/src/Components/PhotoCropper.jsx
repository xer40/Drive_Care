/**
 * Crop window for community post photos: shows the chosen photo behind a 16:9 frame so the user can drag and
 * zoom to the part they want, like Instagram does. Only that part is uploaded, so every photo in the feed has
 * the same shape.
 *
 * **Module name:** client/Components/PhotoCropper
 * **Programmer(s):** Daniel Ray
 * **Date:** 2026-12-07
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `PhotoCropper({ file, onCancel, onDone })`: shows the crop window for `file`; calls `onDone(croppedFile)`
 *   with a 16:9 JPEG, or `onCancel()`. A photo the browser can't draw (e.g. HEIC in Chrome) is passed to
 *   `onDone` unchanged.
 * - `cropToFile(image, view, frameWidth)` (private) -> Promise of the cropped File, drawn on a canvas.
 *
 * **Important data structures:**
 *
 * `view` state `{ zoom, x, y }`: the zoom level and where the photo's top-left corner sits inside the frame.
 *
 * **Algorithm / design choice:**
 *
 * The photo always covers the frame: its smallest scale is the larger of frame/photo width and height, and
 * the position is clamped so no empty space shows. Cropping in the browser (canvas) instead of on Cloudinary
 * means the stored photo is exactly what the user picked, and smaller files are uploaded.
 *
 * @module client/Components/PhotoCropper
 * @author Daniel Ray
 * @since 2026-12-07
 */
import { useEffect, useRef, useState } from "react"

import "../Styles/photoCropper.css"

// Feed photos are 16:9. Crops are saved at most this wide (the upload limit is 1600px anyway)
const ASPECT = 16 / 9
const MAX_OUTPUT_WIDTH = 1600
const MAX_ZOOM = 3

// Keeps the photo covering the whole frame: its edges can't move inside the frame's edges
const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

const fitView = (size, frameWidth, view) => {
  const frameHeight = frameWidth / ASPECT
  const scale = Math.max(frameWidth / size.width, frameHeight / size.height) * view.zoom
  const width = size.width * scale
  const height = size.height * scale
  return {
    ...view,
    x: clamp(view.x, frameWidth - width, 0),
    y: clamp(view.y, frameHeight - height, 0),
    scale,
    width,
    height,
  }
}

// Draws the part of the photo inside the frame onto a canvas and returns it as a JPEG file.
// It is never enlarged, so a small photo stays sharp at its own size
const cropToFile = (image, view, frameWidth) => {
  const frameHeight = frameWidth / ASPECT
  const sourceWidth = frameWidth / view.scale
  const sourceHeight = frameHeight / view.scale
  const outputWidth = Math.round(Math.min(MAX_OUTPUT_WIDTH, sourceWidth))
  const outputHeight = Math.round(outputWidth / ASPECT)

  const canvas = document.createElement("canvas")
  canvas.width = outputWidth
  canvas.height = outputHeight
  canvas.getContext("2d").drawImage(
    image,
    -view.x / view.scale, -view.y / view.scale, sourceWidth, sourceHeight,
    0, 0, outputWidth, outputHeight
  )

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error("Could not crop that photo. Please try another one."))
      resolve(new File([blob], "post-photo.jpg", { type: "image/jpeg" }))
    }, "image/jpeg", 0.9)
  })
}

function PhotoCropper({ file, onCancel, onDone }) {
  const frameRef = useRef(null)
  const imageRef = useRef(null)
  const dragRef = useRef(null)
  const linkRef = useRef(null) // the link the photo is currently loading from

  const [frameWidth, setFrameWidth] = useState(0)
  const [size, setSize] = useState(null) // the photo's own width and height, once loaded
  const [view, setView] = useState(null)
  const [error, setError] = useState("")
  const [saving, setSaving] = useState(false)

  // Show the chosen file. The link is made here, not during render, because React (in development) mounts
  // components twice: a link made once and freed when the first copy unmounts would be dead before the photo
  // loaded, and the photo would fail to show
  useEffect(() => {
    const link = URL.createObjectURL(file)
    linkRef.current = link
    imageRef.current.src = link
    return () => URL.revokeObjectURL(link)
  }, [file])

  // The frame's width depends on the screen, so measure it (and again if the window is resized)
  useEffect(() => {
    const frame = frameRef.current
    const observer = new ResizeObserver(() => setFrameWidth(frame.clientWidth))
    observer.observe(frame)
    return () => observer.disconnect()
  }, [])

  // Close with Escape
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onCancel()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])

  const shown = view && size && frameWidth ? fitView(size, frameWidth, view) : null

  // Start centred, at the smallest zoom that fills the frame
  const handleLoad = () => {
    const img = imageRef.current
    const natural = { width: img.naturalWidth, height: img.naturalHeight }
    const width = frameRef.current.clientWidth
    const start = fitView(natural, width, { zoom: 1, x: 0, y: 0 })
    setSize(natural)
    setView({ zoom: 1, x: (width - start.width) / 2, y: (width / ASPECT - start.height) / 2 })
  }

  const moveBy = (dx, dy) => setView((current) => fitView(size, frameWidth, { ...current, x: current.x + dx, y: current.y + dy }))

  // Zooming keeps the point in the middle of the frame where it is
  const zoomTo = (zoom) => {
    setView((current) => {
      const before = fitView(size, frameWidth, current)
      const centerX = frameWidth / 2
      const centerY = frameWidth / ASPECT / 2
      const ratio = (before.scale / current.zoom) * zoom / before.scale
      return fitView(size, frameWidth, {
        zoom,
        x: centerX - (centerX - before.x) * ratio,
        y: centerY - (centerY - before.y) * ratio,
      })
    })
  }

  const handlePointerDown = (event) => {
    if (!shown) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY }
  }

  const handlePointerMove = (event) => {
    if (!dragRef.current) return
    moveBy(event.clientX - dragRef.current.x, event.clientY - dragRef.current.y)
    dragRef.current = { x: event.clientX, y: event.clientY }
  }

  const handlePointerUp = () => {
    dragRef.current = null
  }

  // Arrow keys nudge the photo, for people not using a mouse
  const handleKeyDown = (event) => {
    const step = event.shiftKey ? 40 : 10
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }
    if (!moves[event.key] || !shown) return
    event.preventDefault()
    moveBy(...moves[event.key])
  }

  const handleDone = async () => {
    setSaving(true)
    setError("")
    try {
      onDone(await cropToFile(imageRef.current, shown, frameWidth))
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <div className="photo-cropper-backdrop" role="dialog" aria-modal="true" aria-labelledby="photo-cropper-title">
      <div className="photo-cropper">
        <div className="photo-cropper-header">
          <h3 id="photo-cropper-title">Crop your photo</h3>
          <p>Drag to choose what shows in the post. Every feed photo is 16:9.</p>
        </div>

        <div
          ref={frameRef}
          className="photo-cropper-frame"
          tabIndex={0}
          aria-label="Photo crop area. Drag, or use the arrow keys, to move the photo."
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
        >
          <img
            ref={imageRef}
            alt="Photo being cropped"
            draggable={false}
            onLoad={handleLoad}
            // Some photos (like iPhone HEIC files in Chrome) can't be drawn by the browser, so they can't be cropped
            // here. They're used as they are, and the feed crops them to 16:9 around the subject automatically
            onError={(event) => {
              if (event.currentTarget.src === linkRef.current) onDone(file)
            }}
            style={shown
              ? { width: shown.width, height: shown.height, transform: `translate(${shown.x}px, ${shown.y}px)` }
              : { visibility: "hidden" }}
          />
        </div>

        <label className="photo-cropper-zoom">
          <span>Zoom</span>
          <input
            type="range"
            min="1"
            max={MAX_ZOOM}
            step="0.01"
            value={view?.zoom ?? 1}
            disabled={!shown}
            onChange={(event) => zoomTo(Number(event.target.value))}
          />
        </label>

        {error && <p className="photo-cropper-error" role="alert">{error}</p>}

        <div className="photo-cropper-actions">
          <button type="button" className="photo-cropper-cancel" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="photo-cropper-done" onClick={handleDone} disabled={!shown || saving}>
            {saving ? "Cropping..." : "Use Photo"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default PhotoCropper
