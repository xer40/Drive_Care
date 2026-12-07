/**
 * Top bar with the DriveCare logo, the global search box, the AI plan badge and the logged-in user.
 *
 * **Module name:** client/Components/Topbar  
 * **Programmer(s):** Angel Saavedra, Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-10-12 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `Topbar()`: renders the bar; Ctrl/Cmd + K focuses the search box.
 * - `ensureSearchData()`: loads the user's vehicles, their maintenance records and community posts for
 *   searching (cached for 30 seconds).
 * - `matchesQuery(fields, query)`, `findGhostRest(rawQuery, pool)` -> whether an item matches, and the
 *   rest of the word shown as inline autocomplete (Tab accepts it).
 * - `selectItem(item)`: goes to the chosen vehicle, record, post or page, passing what to open in router
 *   state.
 * - `recordRecentSearch(term)`, `removeRecentSearch(term)`, `clearRecentSearches()`: recent searches kept
 *   in localStorage (up to 5).
 * - `handleInputKeyDown(event)`: arrow keys move through results, Enter opens one, Escape closes the list.
 *
 * **Important data structures:**
 *
 * Result groups (vehicles, records, posts, pages) built from the cached data; `QUICK_PAGES` list of app
 *   pages; recent searches array in localStorage.
 *
 * **Algorithm / design choice:**
 *
 * Search runs in the browser over data fetched once and cached briefly, so typing gives instant results
 *   without a request per keystroke.
 *
 * @module client/Components/Topbar
 * @author Angel Saavedra, Shafayat Ahmed Khan Chowdhury
 * @since 2026-10-12 (last updated 2026-12-02)
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  authFetch,
  getTokenPayload,
  isLoggedIn,
} from "../auth.js"
import { useSubscription } from "../subscriptionContext.js"

import "../Styles/topbar.css"

const RECENT_STORAGE_KEY = "dc_recent_searches"
const MAX_RECENT = 5
const CACHE_TTL_MS = 30_000

const COMMUNITY_TOPICS = [
  "Maintenance",
  "Repairs",
  "Troubleshooting",
  "Tires",
  "Brakes",
  "Modifications",
  "Reviews",
  "General",
]

const QUICK_TOPIC_CHIPS = [
  "Brakes",
  "Tires",
  "Maintenance",
  "Troubleshooting",
  "Repairs",
]

const PAGE_TERMS = [
  "maintenance",
  "maintenance records",
  "my vehicles",
  "vehicles",
  "add vehicle",
  "add record",
  "community",
  "trending posts",
  "diagnose issue",
  "profile",
  "home",
  "pricing",
  "upgrade",
  "subscription",
  "pro",
]

const QUICK_PAGES = [
  {
    id: "page-home",
    title: "Home Dashboard",
    subtitle: "Overview of your vehicles and feed",
    icon: "⌂",
    keywords: "home dashboard overview garage",
    to: "/home",
  },
  {
    id: "page-garage",
    title: "My Vehicles",
    subtitle: "Jump to your vehicles on Home",
    icon: "🚗",
    keywords: "garage my garage vehicles cars",
    to: "/home",
    state: { scrollToGarage: true },
  },
  {
    id: "page-add-vehicle",
    title: "Add Vehicle",
    subtitle: "Add a new car to My Vehicles",
    icon: "🚙",
    keywords: "add vehicle new car garage",
    to: "/home",
    state: { openAddVehicle: true },
  },
  {
    id: "page-maint",
    title: "Maintenance & Diagnostics",
    subtitle: "Track service history and costs",
    icon: "🔧",
    keywords: "maintenance diagnostics overview service",
    to: "/maintenance",
    state: { tab: "overview" },
  },
  {
    id: "page-records",
    title: "Maintenance Records",
    subtitle: "View and edit logged services",
    icon: "📋",
    keywords: "records history expenses repairs oil brakes tires",
    to: "/maintenance",
    state: { tab: "records" },
  },
  {
    id: "page-add-record",
    title: "Add Maintenance Record",
    subtitle: "Log a new service or repair",
    icon: "➕",
    keywords: "add log record new service repair",
    to: "/maintenance",
    state: { tab: "add" },
  },
  {
    id: "page-ai",
    title: "AI Diagnostics Assistant",
    subtitle: "Diagnose car issues with DriveCare AI",
    icon: "✨",
    keywords: "ai assistant diagnose chat noise check engine",
    to: "/maintenance",
    state: { tab: "diagnostics" },
  },
  {
    id: "page-community",
    title: "Community Feed",
    subtitle: "Posts, tips, and discussions",
    icon: "👥",
    keywords: "community feed posts discussions",
    to: "/community",
  },
  {
    id: "page-trending",
    title: "Trending Community Posts",
    subtitle: "Most liked and discussed posts",
    icon: "🔥",
    keywords: "trending popular hot posts community",
    to: "/community",
    state: { tab: "trending" },
  },
  {
    id: "page-profile",
    title: "Profile",
    subtitle: "Account settings and vehicles",
    icon: "👤",
    keywords: "profile account user settings",
    to: "/profile",
  },
  {
    id: "page-pricing",
    title: "DriveCare Pro & Pricing",
    subtitle: "3/day · 10/week free AI prompts, or $3.99/mo unlimited",
    icon: "👑",
    keywords: "pricing upgrade subscription pro plan 3.99",
    to: "/pricing",
  },
]

const readRecentSearches = () => {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string" && item.trim()).slice(0, MAX_RECENT)
      : []
  } catch {
    return []
  }
}

const writeRecentSearches = (list) => {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

const matchesQuery = (fields, query) => {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return false
  const haystack = fields
    .filter((field) => field !== null && field !== undefined)
    .join(" ")
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
}

const truncateText = (text, max = 72) => {
  const clean = String(text || "").replace(/\s+/g, " ").trim()
  if (clean.length <= max) return clean
  return `${clean.slice(0, max - 3).trimEnd()}...`
}

const findGhostRest = (rawQuery, pool) => {
  if (!rawQuery || !rawQuery.trim()) return ""
  const lower = rawQuery.toLowerCase()
  const match = pool.find(
    (term) => term.toLowerCase().startsWith(lower) && term.length > rawQuery.length
  )
  return match ? match.slice(rawQuery.length) : ""
}

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

const renderHighlighted = (text, query) => {
  const source = String(text || "")
  const tokens = Array.from(
    new Set(query.trim().toLowerCase().split(/\s+/).filter(Boolean))
  ).sort((a, b) => b.length - a.length)

  if (tokens.length === 0) return source

  const pattern = new RegExp(`(${tokens.map(escapeRegex).join("|")})`, "gi")
  const parts = source.split(pattern)

  return parts.map((part, index) => {
    if (!part) return null
    const isMatch = tokens.some((token) => part.toLowerCase() === token)
    return isMatch ? (
      <mark key={index} className="dc-search-highlight">
        {part}
      </mark>
    ) : (
      <span key={index}>{part}</span>
    )
  })
}

function Topbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { subscription, openUpgradeModal } = useSubscription()

  const userPayload = getTokenPayload()
  const displayName = userPayload?.username || "User"

  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [openForPath, setOpenForPath] = useState("")
  const [activeIndex, setActiveIndex] = useState(0)
  const [recentSearches, setRecentSearches] = useState(readRecentSearches)
  const [searchData, setSearchData] = useState({
    vehicles: [],
    records: [],
    posts: [],
  })
  const [loadingData, setLoadingData] = useState(false)
  const [loadError, setLoadError] = useState("")

  const wrapperRef = useRef(null)
  const inputRef = useRef(null)
  const lastFetchedRef = useRef(0)
  const fetchedPathRef = useRef("")
  const inFlightRef = useRef(false)

  const dropdownOpen = isOpen && openForPath === location.pathname
  const loggedIn = isLoggedIn()

  const recordRecentSearch = (term) => {
    const clean = term.trim()
    if (clean.length < 2) return
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, MAX_RECENT)
      writeRecentSearches(next)
      return next
    })
  }

  const removeRecentSearch = (term) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== term)
      writeRecentSearches(next)
      return next
    })
  }

  const clearRecentSearches = () => {
    setRecentSearches([])
    writeRecentSearches([])
  }

  const ensureSearchData = useCallback(async () => {
    if (!isLoggedIn() || inFlightRef.current) return
    if (
      lastFetchedRef.current > 0 &&
      Date.now() - lastFetchedRef.current < CACHE_TTL_MS &&
      fetchedPathRef.current === location.pathname
    ) {
      return
    }

    inFlightRef.current = true
    setLoadingData(true)
    setLoadError("")

    try {
      const [vehiclesRes, postsRes] = await Promise.allSettled([
        authFetch("/api/vehicles"),
        authFetch("/api/posts?limit=100"),
      ])

      if (vehiclesRes.status === "rejected" && postsRes.status === "rejected") {
        setLoadError("Unable to load search data from server.")
        return
      }

      const vehicles =
        vehiclesRes.status === "fulfilled" ? vehiclesRes.value.vehicles || [] : []
      const posts =
        postsRes.status === "fulfilled" ? postsRes.value.posts || [] : []

      const maintenanceSettled = await Promise.allSettled(
        vehicles.map(async (vehicle) => {
          const data = await authFetch(`/api/vehicles/${vehicle.id}/maintenance`)
          return (data.records || []).map((record) => ({
            ...record,
            vehicleId: vehicle.id,
            vehicleName: `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
          }))
        })
      )

      const records = maintenanceSettled
        .flatMap((res) => (res.status === "fulfilled" ? res.value : []))
        .sort((a, b) =>
          String(b.service_date || "").localeCompare(String(a.service_date || ""))
        )

      setSearchData({ vehicles, records, posts })
      lastFetchedRef.current = Date.now()
      fetchedPathRef.current = location.pathname
    } catch {
      setLoadError("Unable to load search data from server.")
    } finally {
      inFlightRef.current = false
      setLoadingData(false)
    }
  }, [location.pathname])

  useEffect(() => {
    const handleMouseDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleMouseDown)
    return () => document.removeEventListener("mousedown", handleMouseDown)
  }, [])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        inputRef.current?.focus()
        setIsOpen(true)
        setOpenForPath(location.pathname)
        ensureSearchData()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [location.pathname, ensureSearchData])

  const suggestionPool = useMemo(() => {
    const rawTerms = [
      ...PAGE_TERMS,
      ...recentSearches,
      ...searchData.vehicles.flatMap((v) => [
        v.make,
        v.model,
        v.make && v.model ? `${v.make} ${v.model}` : "",
        v.year && v.make && v.model ? `${v.year} ${v.make} ${v.model}` : "",
      ]),
      ...searchData.records.flatMap((r) => [r.service_type, r.category]),
      ...COMMUNITY_TOPICS.map((t) => t.toLowerCase()),
    ]

    const seen = new Set()
    const unique = []
    for (const term of rawTerms) {
      const clean = String(term || "").trim()
      if (!clean) continue
      const key = clean.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        unique.push(clean)
      }
    }
    return unique
  }, [searchData, recentSearches])

  const ghostRest = useMemo(
    () => findGhostRest(query, suggestionPool),
    [query, suggestionPool]
  )

  const { sections, flatItems } = useMemo(() => {
    const q = query.trim()
    if (!q) {
      return { sections: [], flatItems: [] }
    }

    const rawSections = []

    const vehicleItems = searchData.vehicles
      .filter((v) => matchesQuery([v.year, v.make, v.model, v.vin], q))
      .slice(0, 4)
      .map((v) => ({
        id: `vehicle-${v.id}`,
        icon: "🚗",
        title: `${v.year} ${v.make} ${v.model}`,
        subtitle:
          v.current_mileage != null
            ? `${Number(v.current_mileage).toLocaleString()} mi${v.vin ? ` · VIN ${v.vin}` : ""}`
            : v.vin
              ? `VIN ${v.vin}`
              : "View vehicle maintenance",
        badge: "Vehicle",
        to: "/maintenance",
        state: { vehicleId: v.id, tab: "overview" },
      }))
    if (vehicleItems.length > 0) {
      rawSections.push({ title: "My Vehicles", items: vehicleItems })
    }

    const recordItems = searchData.records
      .filter((r) =>
        matchesQuery(
          [r.service_type, r.category, r.service_location, r.service_date, r.vehicleName],
          q
        )
      )
      .slice(0, 4)
      .map((r) => {
        const subParts = [r.vehicleName]
        if (r.service_date) subParts.push(r.service_date)
        if (r.service_location) subParts.push(r.service_location)
        if (r.cost != null) subParts.push(`$${Number(r.cost).toFixed(2)}`)
        return {
          id: `record-${r.vehicleId}-${r.id}`,
          icon: r.category_icon || "🔧",
          title: r.service_type || "Maintenance Record",
          subtitle: subParts.join(" · "),
          badge: r.category || "Record",
          to: "/maintenance",
          state: {
            vehicleId: r.vehicleId,
            tab: "records",
            highlightRecordId: r.id,
          },
        }
      })
    if (recordItems.length > 0) {
      rawSections.push({ title: "Maintenance Records", items: recordItems })
    }

    const topicItems = COMMUNITY_TOPICS.filter((topic) => matchesQuery([topic], q))
      .slice(0, 3)
      .map((topic) => ({
        id: `topic-${topic}`,
        icon: "#",
        title: topic,
        subtitle: `Filter community posts by #${topic}`,
        badge: "Topic",
        to: `/community?topic=${encodeURIComponent(topic)}`,
      }))
    if (topicItems.length > 0) {
      rawSections.push({ title: "Community Topics", items: topicItems })
    }

    const postItems = searchData.posts
      .filter((p) =>
        matchesQuery(
          [p.body, p.topic, p.username, p.vehicle_year, p.vehicle_make, p.vehicle_model],
          q
        )
      )
      .slice(0, 4)
      .map((p) => {
        const vehicleLabel = p.vehicle_make
          ? `${p.vehicle_year || ""} ${p.vehicle_make} ${p.vehicle_model || ""}`.trim()
          : ""
        const subParts = [p.username || "DriveCare User"]
        if (p.topic) subParts.push(`#${p.topic}`)
        if (vehicleLabel) subParts.push(vehicleLabel)
        return {
          id: `post-${p.id}`,
          icon: "💬",
          title: p.body ? truncateText(p.body, 68) : `#${p.topic || "Community"} post`,
          subtitle: subParts.join(" · "),
          badge: "Post",
          to: `/community?post=${p.id}`,
        }
      })
    if (postItems.length > 0) {
      rawSections.push({ title: "Community Posts", items: postItems })
    }

    const pageItems = QUICK_PAGES.filter((page) =>
      matchesQuery([page.title, page.subtitle, page.keywords], q)
    )
      .slice(0, 3)
      .map((page) => ({
        id: page.id,
        icon: page.icon,
        title: page.title,
        subtitle: page.subtitle,
        badge: "Page",
        to: page.to,
        state: page.state,
      }))
    if (pageItems.length > 0) {
      rawSections.push({ title: "Pages", items: pageItems })
    }

    const actionItems = [
      {
        id: "action-ai",
        icon: "✨",
        title: `Ask DriveCare AI: "${truncateText(q, 48)}"`,
        subtitle: searchData.vehicles[0]
          ? `Open AI Diagnostics for your ${searchData.vehicles[0].year} ${searchData.vehicles[0].make} ${searchData.vehicles[0].model}`
          : "Open AI Diagnostics Assistant",
        badge: "AI",
        to: "/maintenance",
        state: {
          diagnoseQuestion: q,
          vehicleId: searchData.vehicles[0]?.id,
        },
      },
      {
        id: "action-community",
        icon: "🔎",
        title: `Search Community for "${truncateText(q, 48)}"`,
        subtitle: "Filter community feed posts by keyword",
        badge: "Community",
        to: `/community?q=${encodeURIComponent(q)}`,
      },
    ]
    rawSections.push({ title: "Actions", items: actionItems })

    const indexedFlat = []
    const indexedSections = rawSections.map((section) => ({
      title: section.title,
      items: section.items.map((item) => {
        const flatIndex = indexedFlat.length
        const indexedItem = { ...item, flatIndex }
        indexedFlat.push(indexedItem)
        return indexedItem
      }),
    }))

    return { sections: indexedSections, flatItems: indexedFlat }
  }, [query, searchData])

  const clampedIndex =
    flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : 0

  const selectItem = (item, { saveQuery = true } = {}) => {
    if (saveQuery && query.trim()) {
      recordRecentSearch(query.trim())
    }
    const nextState = item.state
      ? { ...item.state, searchNonce: Date.now() }
      : undefined
    navigate(item.to, nextState ? { state: nextState } : undefined)
    setIsOpen(false)
    setQuery("")
    setActiveIndex(0)
    inputRef.current?.blur()
  }

  const handleInputKeyDown = (event) => {
    if (event.key === "Tab" && ghostRest) {
      event.preventDefault()
      setQuery(query + ghostRest)
      setActiveIndex(0)
      return
    }

    if (
      event.key === "ArrowRight" &&
      ghostRest &&
      inputRef.current?.selectionStart === query.length &&
      inputRef.current?.selectionEnd === query.length
    ) {
      event.preventDefault()
      setQuery(query + ghostRest)
      setActiveIndex(0)
      return
    }

    if (event.key === "Escape") {
      setIsOpen(false)
      inputRef.current?.blur()
      return
    }

    if (event.key === "ArrowDown") {
      if (!dropdownOpen) {
        setIsOpen(true)
        setOpenForPath(location.pathname)
        ensureSearchData()
        return
      }
      if (flatItems.length > 0) {
        event.preventDefault()
        setActiveIndex((prev) => (prev + 1) % flatItems.length)
      }
      return
    }

    if (event.key === "ArrowUp") {
      if (dropdownOpen && flatItems.length > 0) {
        event.preventDefault()
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length)
      }
      return
    }

    if (event.key === "Enter" && dropdownOpen && flatItems.length > 0) {
      event.preventDefault()
      const chosen = flatItems[clampedIndex] || flatItems[0]
      if (chosen) selectItem(chosen)
    }
  }

  const quickNavLinks = QUICK_PAGES.filter((p) =>
    ["page-garage", "page-records", "page-ai", "page-community"].includes(p.id)
  )

  return (
    <header className="dc-topbar">
      <Link className="dc-topbar-title" to="/home">
        <svg
          className="dc-topbar-logo"
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.5 2.8C2.1 10.7 2 10.8 2 11v5c0 .6.4 1 1 1h2" />
          <circle cx="7" cy="17" r="2" />
          <circle cx="17" cy="17" r="2" />
        </svg>
        DriveCare
      </Link>

      {/* Search */}
      <div className="dc-search-wrapper" ref={wrapperRef}>
        <div className="dc-search-container">
          <svg
            className="dc-search-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>

          <div className="dc-search-input-stage">
            {ghostRest && (
              <div className="dc-search-ghost" aria-hidden="true">
                <span className="dc-search-ghost-typed">{query}</span>
                <span className="dc-search-ghost-rest">{ghostRest}</span>
              </div>
            )}

            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Global search"
              aria-expanded={dropdownOpen}
              aria-controls="dc-search-results"
              aria-autocomplete="both"
              placeholder="Search my vehicles, maintenance, posts, or ask AI..."
              className="dc-search-input"
              value={query}
              onFocus={() => {
                setIsOpen(true)
                setOpenForPath(location.pathname)
                ensureSearchData()
              }}
              onChange={(event) => {
                setQuery(event.target.value)
                setActiveIndex(0)
                setIsOpen(true)
                setOpenForPath(location.pathname)
                ensureSearchData()
              }}
              onKeyDown={handleInputKeyDown}
            />
          </div>

          {ghostRest && <kbd className="dc-search-tab-hint">Tab</kbd>}

          {query ? (
            <button
              type="button"
              className="dc-search-clear"
              aria-label="Clear search"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setQuery("")
                setActiveIndex(0)
                inputRef.current?.focus()
              }}
            >
              ✕
            </button>
          ) : (
            <kbd className="dc-search-shortcut">Ctrl K</kbd>
          )}
        </div>

        {dropdownOpen && (
          <div
            id="dc-search-results"
            className="dc-search-dropdown"
            role="listbox"
            aria-label="Search results"
          >
            {!query.trim() ? (
              <>
                {!loggedIn && (
                  <div className="dc-search-status">
                    Sign in to search your saved vehicles and maintenance records.
                  </div>
                )}
                {loggedIn && loadingData && (
                  <div className="dc-search-status">
                    Loading your vehicles, maintenance, and community posts...
                  </div>
                )}

                {recentSearches.length > 0 && (
                  <div className="dc-search-section">
                    <div className="dc-search-section-header">
                      <span className="dc-search-section-title">Recent Searches</span>
                      <button
                        type="button"
                        className="dc-search-clear-recent"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={clearRecentSearches}
                      >
                        Clear
                      </button>
                    </div>
                    <div className="dc-search-quick-chips">
                      {recentSearches.map((term) => (
                        <span key={term} className="dc-search-recent-chip-wrap">
                          <button
                            type="button"
                            className="dc-search-chip"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setQuery(term)
                              setActiveIndex(0)
                              inputRef.current?.focus()
                              ensureSearchData()
                            }}
                          >
                            🕒 {term}
                          </button>
                          <button
                            type="button"
                            className="dc-search-chip-remove"
                            aria-label={`Remove ${term} from recent searches`}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => removeRecentSearch(term)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="dc-search-section">
                  <div className="dc-search-section-title">Popular Topics</div>
                  <div className="dc-search-quick-chips">
                    {QUICK_TOPIC_CHIPS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        className="dc-search-chip"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          navigate(`/community?topic=${encodeURIComponent(topic)}`)
                          setIsOpen(false)
                          inputRef.current?.blur()
                        }}
                      >
                        #{topic}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dc-search-section">
                  <div className="dc-search-section-title">Quick Jump</div>
                  {quickNavLinks.map((page) => (
                    <button
                      key={page.id}
                      type="button"
                      className="dc-search-item"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectItem(page, { saveQuery: false })}
                    >
                      <span className="dc-search-item-icon" aria-hidden="true">
                        {page.icon}
                      </span>
                      <span className="dc-search-item-body">
                        <span className="dc-search-item-title">{page.title}</span>
                        <span className="dc-search-item-sub">{page.subtitle}</span>
                      </span>
                      <span className="dc-search-item-badge">Page</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                {loadingData && flatItems.length <= 2 && (
                  <div className="dc-search-status">
                    Searching your vehicles, maintenance, and community...
                  </div>
                )}
                {loadError && <div className="dc-search-status">{loadError}</div>}

                {sections.map((section) => (
                  <div key={section.title} className="dc-search-section">
                    <div className="dc-search-section-title">{section.title}</div>
                    {section.items.map((item) => {
                      const isActive = item.flatIndex === clampedIndex
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          className={`dc-search-item${isActive ? " active" : ""}`}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveIndex(item.flatIndex)}
                          onClick={() => selectItem(item)}
                        >
                          <span className="dc-search-item-icon" aria-hidden="true">
                            {item.icon}
                          </span>
                          <span className="dc-search-item-body">
                            <span className="dc-search-item-title">
                              {renderHighlighted(item.title, query)}
                            </span>
                            {item.subtitle && (
                              <span className="dc-search-item-sub">{item.subtitle}</span>
                            )}
                          </span>
                          {item.badge && (
                            <span className="dc-search-item-badge">{item.badge}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Right Side */}
      <div className="dc-topbar-actions">
        {loggedIn && (
          <button
            type="button"
            className={`dc-plan-pill ${subscription.is_pro ? "pro" : subscription.limit_reached ? "limit" : "trial"}`}
            onClick={() => {
              if (!subscription.is_pro && subscription.weekly_limit_reached) {
                openUpgradeModal("topbar")
              } else {
                navigate("/pricing")
              }
            }}
          >
            {subscription.is_pro
              ? "👑 Pro"
              : subscription.weekly_limit_reached
                ? "👑 Upgrade · $3.99/mo"
                : subscription.daily_limit_reached
                  ? "⏳ Daily Limit · 0/3"
                  : `✨ ${subscription.daily_remaining ?? 3}/${subscription.daily_limit ?? 3} Today`}
          </button>
        )}

        <div
          className="dc-user-profile"
          onClick={() => navigate("/profile")}
        >
          <div className="dc-avatar-placeholder">
            {displayName.charAt(0).toUpperCase()}
          </div>

          <div className="dc-user-info">
            <span className="dc-user-name">{displayName}</span>
            {!loggedIn && <span className="dc-user-role">Log In</span>}
          </div>
        </div>
      </div>
    </header>
  )
}

export default Topbar
