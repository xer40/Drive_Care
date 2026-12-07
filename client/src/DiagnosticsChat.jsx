/**
 * Chat with the AI diagnostic assistant about one vehicle, with a sidebar of past conversations.
 *
 * **Module name:** client/DiagnosticsChat  
 * **Programmer(s):** Kevin Aguilar, Daniel Ray, Shafayat Ahmed Khan Chowdhury  
 * **Date:** 2026-10-19 (last updated 2026-12-02)
 *
 * **Important functions (inputs -> outputs):**
 *
 * - `DiagnosticsChat({ vehicleId, vehicleName, initialMessage })`: shows the conversation, the input box
 *   and the chat history.
 * - `send(text)`: POSTs `{ message, conversation_id, vehicle_id }` to `/api/chat` and appends the reply;
 *   opens the upgrade window when the free limit is reached (402).
 * - `loadConversation(id)`, `deleteConversation(id, event)`: open or delete a past conversation
 *   (`/api/conversations/:id`).
 * - `handleSubmit(e)`, `handleKeyDown(e)` (Enter sends), `startOver()` (new conversation).
 *
 * **Important data structures:**
 *
 * `messages` array of `{ role, content, tools_used }`; `conversationId`; `conversations` list for the
 *   history.
 *
 * **Algorithm / design choice:**
 *
 * The parent re-mounts this component with a new React `key` when the selected car changes, which resets
 *   all chat state without extra code.
 *
 * @module client/DiagnosticsChat
 * @author Kevin Aguilar, Daniel Ray, Shafayat Ahmed Khan Chowdhury
 * @since 2026-10-19 (last updated 2026-12-02)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { authFetch } from './auth.js'
import { formatResetTime, useSubscription } from './subscriptionContext.js'
import Markdown from './Markdown.jsx'
import './DiagnosticsChat.css'

// Chat with the AI diagnostic assistant about one vehicle. The backend gives the assistant this car's
// service history and lets it look up more (older records, reminders, past chats, community posts).
// Past conversations are persisted in PostgreSQL and browsable from the Chat History sidebar.

// Friendly names for the lookups the assistant ran, shown under its answer
const TOOL_LABELS = {
  list_my_vehicles: 'your vehicles',
  get_maintenance_records: 'your maintenance records',
  get_reminders: 'your service reminders',
  search_past_diagnoses: 'your past conversations',
  search_community_posts: 'community posts',
}

const formatConvDate = (iso) => {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

const formatVehicleLabel = (conv) => {
  if (!conv?.vehicle_make) return ''
  return `${conv.vehicle_year || ''} ${conv.vehicle_make} ${conv.vehicle_model || ''}`.trim()
}

function DiagnosticsChat({ vehicleId, vehicleName, initialMessage }) {
  const navigate = useNavigate()
  const { subscription, syncSubscription, openUpgradeModal } = useSubscription()
  const [conversationId, setConversationId] = useState(null)
  const [activeConversationVehicle, setActiveConversationVehicle] = useState('')
  // Each message: { id, role: 'user' | 'assistant', content, toolsUsed? }
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const endRef = useRef(null)

  // Persisted AI conversation history
  const [conversations, setConversations] = useState([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState('')
  const [loadingConvId, setLoadingConvId] = useState(null)
  const [deletingConvId, setDeletingConvId] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(true)

  const refreshConversations = useCallback(async () => {
    try {
      const data = await authFetch('/api/conversations')
      setConversations(data.conversations || [])
      setHistoryError('')
    } catch (err) {
      setHistoryError(err.message || 'Could not load chat history.')
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  useEffect(() => {
    let ignore = false
    authFetch('/api/conversations')
      .then((data) => {
        if (ignore) return
        setConversations(data.conversations || [])
        setHistoryError('')
      })
      .catch((err) => {
        if (!ignore) setHistoryError(err.message || 'Could not load chat history.')
      })
      .finally(() => {
        if (!ignore) setHistoryLoading(false)
      })
    return () => {
      ignore = true
    }
  }, [])

  // Keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, sending])

  const loadConversation = async (id) => {
    if (sending || loadingConvId === id) return
    setLoadingConvId(id)
    setError('')
    try {
      const data = await authFetch(`/api/conversations/${id}`)
      setConversationId(data.conversation.id)
      setActiveConversationVehicle(formatVehicleLabel(data.conversation))
      setMessages(data.messages || [])
    } catch (err) {
      setError(err.message || 'Could not load conversation.')
    } finally {
      setLoadingConvId(null)
    }
  }

  const deleteConversation = async (id, event) => {
    event.stopPropagation()
    if (deletingConvId === id) return
    setDeletingConvId(id)
    try {
      await authFetch(`/api/conversations/${id}`, { method: 'DELETE' })
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (conversationId === id) {
        setConversationId(null)
        setActiveConversationVehicle('')
        setMessages([])
        setError('')
      }
    } catch (err) {
      setError(err.message || 'Could not delete conversation.')
    } finally {
      setDeletingConvId(null)
    }
  }

  const send = async (text) => {
    const message = text.trim()
    if (!message || sending) return
    if (!subscription.is_pro && subscription.weekly_limit_reached) {
      openUpgradeModal('diagnostics')
      return
    }
    if (!subscription.is_pro && subscription.daily_limit_reached) {
      return
    }

    setError('')
    setInput('')
    setSending(true)
    // Show the question straight away; it is replaced by the saved copy when the answer arrives
    setMessages((prev) => [...prev, { id: 'pending', role: 'user', content: message }])

    try {
      const data = await authFetch('/api/chat', {
        method: 'POST',
        body: { message, conversation_id: conversationId, vehicle_id: vehicleId },
      })
      if (data.subscription) {
        syncSubscription(data.subscription)
      }
      const [question, answer] = data.messages
      setConversationId(data.conversation.id)
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== 'pending'),
        question,
        { ...answer, toolsUsed: data.tools_used },
      ])
      refreshConversations()
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== 'pending'))
      setInput(message)
      if (err.status === 429 || err.data?.code === 'AI_DAILY_LIMIT_REACHED') {
        if (err.data?.subscription) syncSubscription(err.data.subscription)
        setError('')
        return
      }
      if (
        err.status === 402 ||
        err.data?.code === 'AI_WEEKLY_LIMIT_REACHED' ||
        err.data?.code === 'AI_LIMIT_REACHED'
      ) {
        if (err.data?.subscription) syncSubscription(err.data.subscription)
        setError('')
        openUpgradeModal('diagnostics')
        return
      }
      setError(err.message === 'Failed to fetch' ? "Can't reach the server. Is the backend running?" : err.message)
    } finally {
      setSending(false)
    }
  }

  // A question typed into the Quick Diagnostics card is sent as soon as the chat opens.
  // The ref stops React's development double-run from sending it twice
  const sentInitial = useRef(false)
  useEffect(() => {
    if (initialMessage && !sentInitial.current) {
      sentInitial.current = true
      const timer = window.setTimeout(() => {
        if (!subscription.is_pro && subscription.weekly_limit_reached) {
          openUpgradeModal('diagnostics')
        } else if (!subscription.is_pro && subscription.daily_limit_reached) {
          // Leave the daily limit notice visible inline without auto-popping checkout
        } else {
          send(initialMessage)
        }
      }, 0)
      return () => window.clearTimeout(timer)
    }
    // Only on first open; send is recreated every render and doesn't need to re-trigger this
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSubmit = (e) => {
    e.preventDefault()
    send(input)
  }

  // Enter sends, Shift+Enter adds a new line
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(input)
    }
  }

  const startOver = () => {
    setConversationId(null)
    setActiveConversationVehicle('')
    setMessages([])
    setError('')
  }

  const dailyLimit = subscription.daily_limit ?? 3
  const weeklyLimit = subscription.weekly_limit ?? 10
  const dailyRemaining = subscription.daily_remaining ?? 0
  const weeklyRemaining = subscription.weekly_remaining ?? 0
  const isDailyBlocked = !subscription.is_pro && subscription.daily_limit_reached && !subscription.weekly_limit_reached
  const isWeeklyBlocked = !subscription.is_pro && subscription.weekly_limit_reached
  const displayedVehicle = activeConversationVehicle || vehicleName

  return (
    <div className="diag-workspace">
      {/* ======================================
          PERSISTED AI CHAT HISTORY SIDEBAR
      ====================================== */}
      <aside className={`diag-history-panel${historyOpen ? '' : ' collapsed'}`}>
        <div className="diag-history-header">
          <div className="diag-history-heading">
            <span>Chat History</span>
            <span className="diag-history-count">{conversations.length}</span>
          </div>
          <div className="diag-history-controls">
            <button
              type="button"
              className="diag-new-chat-btn"
              onClick={startOver}
              disabled={sending}
              title="Start a new AI conversation"
            >
              + New Chat
            </button>
            <button
              type="button"
              className="diag-history-toggle"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-label={historyOpen ? 'Collapse chat history' : 'Expand chat history'}
            >
              {historyOpen ? '▾' : '▸'}
            </button>
          </div>
        </div>

        {historyOpen && (
          <div className="diag-history-list">
            {historyLoading ? (
              <p className="diag-history-empty">Loading chat history...</p>
            ) : historyError ? (
              <p className="diag-history-empty">{historyError}</p>
            ) : conversations.length === 0 ? (
              <p className="diag-history-empty">
                No past diagnoses yet. Your saved conversations will appear here.
              </p>
            ) : (
              conversations.map((conv) => {
                const carLabel = formatVehicleLabel(conv)
                const isActive = conversationId === conv.id
                const msgCount = Number(conv.message_count || 0)
                return (
                  <div
                    key={conv.id}
                    role="button"
                    tabIndex={0}
                    className={`diag-history-item${isActive ? ' active' : ''}`}
                    onClick={() => loadConversation(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        loadConversation(conv.id)
                      }
                    }}
                  >
                    <div className="diag-history-item-top">
                      <strong className="diag-history-title">
                        {loadingConvId === conv.id
                          ? 'Loading...'
                          : conv.title || 'Diagnostic Conversation'}
                      </strong>
                      <button
                        type="button"
                        className="diag-history-delete"
                        aria-label="Delete conversation"
                        onClick={(e) => deleteConversation(conv.id, e)}
                        disabled={deletingConvId === conv.id}
                        title="Delete conversation"
                      >
                        {deletingConvId === conv.id ? '…' : '✕'}
                      </button>
                    </div>
                    <div className="diag-history-meta">
                      {carLabel && <span className="diag-history-car">{carLabel}</span>}
                      <span>
                        {formatConvDate(conv.updated_at)}
                        {msgCount > 0 ? ` · ${msgCount} msgs` : ''}
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </aside>

      {/* ======================================
          MAIN AI CHAT WORKSPACE
      ====================================== */}
      <div className="diag">
        <div className="diag-hero">
          <div className="diag-hero-top">
            <div className="diag-brand">
              <span className="diag-brand-icon">✦</span>
              <span>DRIVECARE INTELLIGENCE</span>
            </div>

            <div className="diag-ai-status">
              <span className="diag-status-dot"></span>
              {subscription.is_pro
                ? '👑 DRIVECARE PRO · UNLIMITED'
                : isWeeklyBlocked
                  ? `🔒 0/${weeklyLimit} WEEKLY PROMPTS LEFT`
                  : isDailyBlocked
                    ? `⏳ 0/${dailyLimit} TODAY · ${weeklyRemaining}/${weeklyLimit} WEEK`
                    : `✨ ${dailyRemaining}/${dailyLimit} TODAY · ${weeklyRemaining}/${weeklyLimit} WEEK`}
            </div>
          </div>

          <div className="diag-hero-content">
            <div className="diag-hero-text">
              <span className="diag-eyebrow">
                NEXT-GENERATION VEHICLE DIAGNOSTICS
              </span>

              <h2>
                Your Vehicle.
                <br />
                <span>Our Intelligence.</span>
              </h2>

              <p>
                Advanced AI-powered automotive assistance.
                Describe your vehicle's symptoms and receive
                personalized diagnostic guidance.
              </p>
            </div>

            <div className="diag-hero-visual">
              <div className="diag-ai-orb">
                <span>✦</span>
              </div>
            </div>
          </div>

          <div className="diag-vehicle-panel">
            <div className="diag-vehicle-icon">
              🚘
            </div>

            <div className="diag-vehicle-info">
              <span>{activeConversationVehicle ? 'CONVERSATION VEHICLE' : 'SELECTED VEHICLE'}</span>

              <strong>
                {displayedVehicle || "No Vehicle Selected"}
              </strong>

              <small>
                {displayedVehicle
                  ? "Vehicle context available for AI diagnostics"
                  : "Add a vehicle to enable personalized diagnostics"}
              </small>
            </div>

            <div className="diag-vehicle-badge">
              ● AI READY
            </div>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              className="diag-new"
              onClick={startOver}
              disabled={sending}
            >
              ↻ New Conversation
            </button>
          )}
        </div>

        <div className="diag-thread">
          {messages.length === 0 && (
            <div className="diag-empty">
              <div className="diag-welcome">
                <span className="diag-welcome-label">
                  ◉ DIAGNOSTIC COMMAND CENTER
                </span>

                <h3>What can I help you diagnose?</h3>

                <p>
                  Select a vehicle system below, pick a past chat from Chat History, or describe the symptoms
                  you're experiencing to begin an AI-assisted diagnosis.
                </p>
              </div>

              <div className="diag-diagnostic-grid">
                <button
                  type="button"
                  className="diag-diagnostic-card"
                  onClick={() => setInput("I hear an unusual noise when driving or braking")}
                >
                  <span className="diag-card-icon">🔊</span>
                  <strong>Unusual Noises</strong>
                  <small>Brakes, suspension, and mechanical sounds</small>
                </button>

                <button
                  type="button"
                  className="diag-diagnostic-card"
                  onClick={() => setInput("A warning light appeared on my dashboard")}
                >
                  <span className="diag-card-icon">⚠️</span>
                  <strong>Warning Lights</strong>
                  <small>Dashboard alerts and warning indicators</small>
                </button>

                <button
                  type="button"
                  className="diag-diagnostic-card"
                  onClick={() => setInput("My vehicle is experiencing engine or performance issues")}
                >
                  <span className="diag-card-icon">⚙️</span>
                  <strong>Engine & Performance</strong>
                  <small>Acceleration, power, and engine behavior</small>
                </button>

                <button
                  type="button"
                  className="diag-diagnostic-card"
                  onClick={() => setInput("My vehicle is having battery or electrical problems")}
                >
                  <span className="diag-card-icon">🔋</span>
                  <strong>Electrical Systems</strong>
                  <small>Battery, starting, and electrical issues</small>
                </button>
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id} className={`diag-message ${message.role}`}>
              {message.role === 'assistant' ? <Markdown text={message.content} /> : <p>{message.content}</p>}
              {message.toolsUsed?.length > 0 && (
                <span className="diag-checked">
                  Checked {message.toolsUsed.map((tool) => TOOL_LABELS[tool] || tool).join(', ')}
                </span>
              )}
            </div>
          ))}

          {sending && (
            <div className="diag-message assistant diag-thinking">
              <span className="diag-dots"><i /><i /><i /></span>
              Analyzing your car's history...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && <p className="diag-error">{error}</p>}

        {!subscription.is_pro && !subscription.limit_reached && subscription.prompts_remaining === 1 && (
          <div className="diag-low-quota-bar">
            <span>
              ⚡{' '}
              <strong>
                {weeklyRemaining === 1
                  ? '1 free AI prompt left this week'
                  : '1 free AI prompt left today'}
              </strong>{' '}
              ({weeklyRemaining}/{weeklyLimit} weekly remaining) — Upgrade to DriveCare Pro ($3.99/mo) for unlimited diagnostics.
            </span>
            <button
              type="button"
              className="diag-low-quota-btn"
              onClick={() => openUpgradeModal('diagnostics')}
            >
              Upgrade
            </button>
          </div>
        )}

        {isDailyBlocked ? (
          <div className="diag-daily-limit-gate" role="status">
            <div className="diag-daily-badge">⏳ DAILY LIMIT REACHED (3 / 3 TODAY)</div>
            <h3>You&apos;ve reached your daily limit of {dailyLimit} free AI prompts</h3>
            <div className="diag-reset-pill">
              🕒 Daily limit resets <strong>{formatResetTime(subscription.daily_resets_at)}</strong>
            </div>
            <p>
              You still have <strong>{weeklyRemaining} of {weeklyLimit} free prompts</strong> left this week once your daily window resets,
              and you can browse your saved <strong>Chat History</strong> anytime. Need more answers right now? Upgrade to DriveCare Pro for unlimited diagnostics.
            </p>
            <div className="diag-paywall-actions">
              <button
                type="button"
                className="diag-paywall-upgrade-btn"
                onClick={() => openUpgradeModal('diagnostics-daily')}
              >
                👑 Upgrade to DriveCare Pro — $3.99/mo
              </button>
              <button
                type="button"
                className="diag-paywall-plans-btn"
                onClick={() => navigate('/pricing')}
              >
                View Plans →
              </button>
            </div>
          </div>
        ) : isWeeklyBlocked ? (
          <div className="diag-paywall-gate" role="status">
            <div className="diag-paywall-badge">🔒 WEEKLY LIMIT REACHED (10 / 10 THIS WEEK)</div>
            <h3>Unlock Unlimited DriveCare AI for $3.99/month</h3>
            <div className="diag-reset-pill">
              🕒 Weekly quota resets <strong>{formatResetTime(subscription.weekly_resets_at)}</strong>
            </div>
            <p>
              You&apos;ve used all {weeklyLimit} free AI diagnostic prompts for this 7-day window.
              Your Chat History remains accessible, or you can upgrade to DriveCare Pro for unlimited questions and follow-ups across every vehicle.
            </p>
            <div className="diag-paywall-actions">
              <button
                type="button"
                className="diag-paywall-upgrade-btn"
                onClick={() => openUpgradeModal('diagnostics-weekly')}
              >
                👑 Upgrade to Pro — $3.99/mo
              </button>
              <button
                type="button"
                className="diag-paywall-plans-btn"
                onClick={() => navigate('/pricing')}
              >
                Compare Plans →
              </button>
            </div>
          </div>
        ) : (
          <form className="diag-composer" onSubmit={handleSubmit}>
            <div className="diag-input-header">
              <span className="diag-input-indicator"></span>
              <span>DIAGNOSTIC INPUT</span>
            </div>

            <div className="diag-input-container">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  messages.length === 0
                    ? "Describe your vehicle's symptoms, noises, or warning lights..."
                    : "Ask DriveCare AI a follow-up question..."
                }
                rows={3}
                disabled={sending}
              />

              <button
                type="submit"
                className="diag-send-button"
                disabled={sending || !input.trim()}
              >
                {sending ? (
                  <>◉ Analyzing...</>
                ) : (
                  <>✦ Run AI Diagnostics →</>
                )}
              </button>
            </div>

            <div className="diag-input-footer">
              <span>⚡ AI-POWERED ANALYSIS</span>
              <span>ENTER TO SEND · SHIFT + ENTER FOR NEW LINE</span>
            </div>
          </form>
        )}

        <p className="diag-disclaimer">
          AI suggestions are not a substitute for an inspection by a qualified mechanic.
        </p>
      </div>
    </div>
  )
}

export default DiagnosticsChat
