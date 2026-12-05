const conversationStore = new Map<string, ConversationState>()

export interface ParsedBooking {
  date: string
  startTime?: string
  endTime?: string
  courtId?: string
  facilityId?: string
  courtName?: string
  facilityName?: string
  playerName?: string
  playerPhone?: string
  notes?: string
  needsTimeClarification?: boolean
  needsCourtSelection?: boolean
  availableCourts?: Array<{ id: string; name: string; facilityName: string }>
  status?: "awaiting_confirmation" | "confirmed"
  confirmationGiven?: boolean
  confirmationRequested?: boolean
}

export interface MessageHistory {
  role: "user" | "assistant"
  content: string
  timestamp: number
}

export interface ConversationState {
  step: "initial" | "awaiting_court" | "awaiting_time_clarification" | "awaiting_confirmation" | "awaiting_court_confirmation" | "confirmed"
  parsed: ParsedBooking
  ownerId: string
  ownerPhone: string
  createdAt: number
  updatedAt: number
  history: MessageHistory[]
}

const STORE_TTL = 10 * 60 * 1000
const MAX_HISTORY = 10 // Keep last 10 messages

export function getConversation(phone: string): ConversationState | undefined {
  const state = conversationStore.get(phone)
  if (!state) return undefined
  if (Date.now() - state.updatedAt > STORE_TTL) {
    conversationStore.delete(phone)
    return undefined
  }
  return state
}

export function setConversation(phone: string, state: ConversationState) {
  state.updatedAt = Date.now()
  conversationStore.set(phone, state)
}

export function addMessageToHistory(phone: string, role: "user" | "assistant", content: string) {
  const state = conversationStore.get(phone)
  if (!state) return
  if (!state.history) state.history = []
  state.history.push({ role, content, timestamp: Date.now() })
  // Keep only last MAX_HISTORY messages
  if (state.history.length > MAX_HISTORY) {
    state.history = state.history.slice(-MAX_HISTORY)
  }
  state.updatedAt = Date.now()
  conversationStore.set(phone, state)
}

export function clearConversation(phone: string) {
  conversationStore.delete(phone)
}

export function cleanupExpired() {
  const now = Date.now()
  conversationStore.forEach((state, phone) => {
    if (now - state.updatedAt > STORE_TTL) {
      conversationStore.delete(phone)
    }
  })
}

setInterval(cleanupExpired, 5 * 60 * 1000)