import { NextRequest, NextResponse } from "next/server"
import prisma from "@/lib/prisma"
import {
  getConversation,
  setConversation,
  clearConversation,
  addMessageToHistory,
  ConversationState,
  ParsedBooking,
} from "@/lib/whatsapp/conversationStore"
import { encode } from "next-auth/jwt"

const KILO_API_URL = process.env.KILO_API_URL || "https://ai-gateway.kilo.ai/api/v1/chat/completions"
const KILO_API_KEY = process.env.KILO_API_KEY
const KILO_MODEL = process.env.KILO_MODEL || "kilo-auto/small"

const MCP_API_URL = process.env.NEXT_PUBLIC_APP_URL || "https://strikora.in"
const MCP_ENDPOINT = `${MCP_API_URL}/api/mcp`

// Extract booking id from various MCP response shapes
function extractBookingId(result: any): string | undefined {
  if (!result) return undefined
  if (result.id) return result.id
  if (result.data?.id) return result.data.id
  if (result.booking?.id) return result.booking.id
  if (result.result?.id) return result.result.id
  return undefined
}

// Tools the AI can use for booking (OpenAI function calling format)
const AI_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_owner_courts",
      description: "Get all active courts for the current owner",
      parameters: { type: "object", properties: {}, required: [] }
    }
  },
  {
    type: "function",
    function: {
      name: "check_availability",
      description: "Check if a court is available at a specific date/time",
      parameters: {
        type: "object",
        properties: {
          courtId: { type: "string", description: "Court ID" },
          date: { type: "string", description: "Date in YYYY-MM-DD format" },
          startTime: { type: "string", description: "Start time in HH:MM 24h format" },
          endTime: { type: "string", description: "End time in HH:MM 24h format" }
        },
        required: ["courtId", "date", "startTime", "endTime"]
      }
    }
  },
  {
    type: "function",
    function: {
      name: "create_booking",
      description: "Create a booking for a court",
      parameters: {
        type: "object",
        properties: {
          courtId: { type: "string", description: "Court ID" },
          facilityId: { type: "string", description: "Facility ID" },
          date: { type: "string", description: "Date in YYYY-MM-DD format" },
          startTime: { type: "string", description: "Start time in HH:MM 24h format" },
          endTime: { type: "string", description: "End time in HH:MM 24h format" },
          playerName: { type: "string", description: "Player name (optional)" },
          playerPhone: { type: "string", description: "Player phone (optional)" }
        },
        required: ["courtId", "facilityId", "date", "startTime", "endTime"]
      }
    }
  }
]

async function callMcpTool(tool: string, params: any, lid: string, owner?: any): Promise<any> {
  let token = ""
  if (owner) {
    token = await encode({
      token: { id: owner.id, role: owner.role, email: owner.email, name: owner.name },
      secret: process.env.NEXTAUTH_SECRET!,
      maxAge: 30 * 24 * 60 * 60,
    })
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-whatsapp-lid": lid,
  }
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    const res = await fetch(MCP_ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify({ tool, params }),
    })

    const json = await res.json()
    if (!res.ok) {
      throw new Error(json.error || `MCP call failed: ${res.status}`)
    }
    return json.result || json
  } catch (e) {
    console.error("[WhatsApp] MCP call failed:", e)
    throw e
  }
}

async function executeAiTool(toolName: string, params: any, lid: string, courts: any[], owner: any, conversation: ConversationState | null): Promise<any> {
  switch (toolName) {
    case "get_owner_courts":
      return { courts: courts.map(c => ({ 
        id: c.id, 
        name: c.name, 
        facilityName: c.facilityName, 
        facilityId: c.facilityId,
        pricePerHour: c.pricePerHour,
        sportType: c.sportType 
      })) }

    case "check_availability": {
      const { courtId, date, startTime, endTime } = params
      if (!date || !startTime) {
        return { error: "Date aur start time bataiye. Example: tomorrow 2 PM" }
      }
      // If no end time, ask user for duration before checking
      if (!endTime) {
        return {
          available: false,
          requestedStart: startTime,
          requestedEnd: null,
          missingEndTime: true,
          message: "End time missing - ask user for duration",
          nearestSlots: [],
        }
      }

      const result = await callMcpTool("player.getAvailability", { courtId, date }, lid, owner)

      const toMins = (t: string) => { const [h, m] = String(t).split(":").map(Number); return (h || 0) * 60 + (m || 0) }
      const startMins = toMins(startTime)

      // If no end time given, default to 1 hour
      const endMins = endTime ? toMins(endTime) : startMins + 60
      const resolvedEndTime = endTime || String(Math.floor(endMins / 60)).padStart(2, "0") + ":" + String(endMins % 60).padStart(2, "0")

      const availableSlots = result?.slots || []
      const bookedSlots = result?.booked || []

      // Check if requested time overlaps with any booking (correct back-to-back boundary handling)
      // Booking times are stored as UTC dates; convert to IST minutes for comparison with naive IST requested times
      const IST_OFFSET = 5 * 60 + 30  // +5:30 hours
      const parseDate = (d: any) => (d instanceof Date ? d : new Date(d))
      const hasOverlap = bookedSlots.some((b: any) => {
        const bStart = parseDate(b.start)
        const bEnd = parseDate(b.end)
        // Convert UTC booking times to IST minutes
        let bStartMins = bStart.getUTCHours() * 60 + bStart.getUTCMinutes() + IST_OFFSET
        let bEndMins = bEnd.getUTCHours() * 60 + bEnd.getUTCMinutes() + IST_OFFSET
        if (bEndMins <= bStartMins) bEndMins += 24 * 60
        if (bStartMins < startMins && startMins > 12 * 60) {
          bStartMins += 24 * 60
          bEndMins += 24 * 60
        }
        return bStartMins < endMins && bEndMins > startMins
      })

      const isAvailable = !hasOverlap

      // Find nearest available slots when requested slot is not available
      let nearestSlots: any[] = []
      if (!isAvailable) {
        nearestSlots = availableSlots
          .filter((s: any) => {
            const sStart = toMins(s.startTime)
            const sEnd = toMins(s.endTime)
            return sEnd <= startMins || sStart >= endMins
          })
          .sort((a: any, b: any) => {
            const aStart = toMins(a.startTime)
            const bStart = toMins(b.startTime)
            const aDiff = Math.abs(aStart - startMins)
            const bDiff = Math.abs(bStart - startMins)
            return aDiff - bDiff
          })
          .slice(0, 3)
      }

      return {
        ...result,
        available: isAvailable,
        requestedStart: startTime,
        requestedEnd: resolvedEndTime,
        nearestSlots,
        message: isAvailable ? "Slot available" : "Slot not available",
      }
    }

    case "create_booking": {
      // Only allow booking after user explicitly confirms (handled by direct confirmation handler)
      if (!conversation || !conversation.parsed?.confirmationGiven) {
        throw new Error("Please confirm first. Say 'haa' or 'yes' to confirm the booking.")
      }
      const { courtId, facilityId, date, startTime, endTime } = params
      // Validate required datetime fields
      if (!date || !startTime || !endTime) {
        throw new Error("Date aur time bataiye. Example: tomorrow 2 PM to 3 PM")
      }
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/
      const timeRegex = /^\d{1,2}:\d{2}$/
      if (!dateRegex.test(date)) {
        throw new Error("Invalid date format. Use YYYY-MM-DD")
      }
      if (!timeRegex.test(startTime) || !timeRegex.test(endTime)) {
        throw new Error("Invalid time format. Use HH:MM")
      }
      let { playerName, playerPhone } = params
      // Auto-fill owner details if not provided (owner is making the booking)
      if (!playerName && owner.name) playerName = owner.name
      if (!playerPhone && owner.phone) playerPhone = owner.phone.replace("+", "").replace(/\s/g, "")
      
      const notes = `Offline booking via WhatsApp by owner.${playerName ? ` Player: ${playerName}` : ""}${playerPhone ? ` (${playerPhone})` : ""}`
      const result = await callMcpTool("player.createBooking", {
        facilityId,
        courtId,
        startTime: `${date}T${startTime}:00`,
        endTime: `${date}T${endTime}:00`,
        isPublic: false,
        maxPlayers: 1,
        notes,
      }, lid, owner)
      
      const bookingId = extractBookingId(result)
      if (!bookingId) {
        throw new Error(`Booking created but no ID returned: ${JSON.stringify(result).slice(0, 200)}`)
      }
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          facility: { select: { name: true, address: true, city: true, state: true } },
          court: { select: { name: true } },
        },
      })
      return booking
    }

    default:
      throw new Error(`Unknown tool: ${toolName}`)
  }
}

async function chatWithAI(
  text: string,
  courts: any[],
  conversation: ConversationState | null,
  conversationKey: string,
  owner: any,
  lid: string
): Promise<string> {
  if (!KILO_API_KEY) {
    console.error("[WhatsApp] KILO_API_KEY not configured")
    return "Sorry, I'm having technical issues. Please try again later."
  }

  const ownerName = owner.name || "Owner"
  const ownerPhone = owner.phone || ""

  const courtNames = courts.map(c => `${c.name} (${c.facilityName}) - ₹${c.pricePerHour}/hr`).join(", ")
  const today = new Date().toISOString().split("T")[0]
  const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0]
  const dayAfterTomorrow = new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0]

  let conversationContext = ""
  if (conversation?.parsed) {
    conversationContext = `\nCurrent booking in progress: ${JSON.stringify(conversation.parsed)}`
    if (conversation.parsed?.availableCourts?.length) {
      conversationContext += `\nAvailable courts for selection: ${conversation.parsed.availableCourts.map(c => c.name).join(", ")}`
    }
  }

  const systemPrompt = `You are a WhatsApp booking assistant for sports courts. Reply in SHORT Hinglish (Hindi + English mix). Be concise - max 2-3 lines.

Owner's courts: ${courtNames}

Today: ${today}
Tomorrow: ${tomorrow}
Day after tomorrow: ${dayAfterTomorrow}${conversationContext}

Tools:
1. get_owner_courts - List courts
2. check_availability - Check slot free
3. create_booking - Book court

IMPORTANT: The user messaging you IS THE OWNER (${ownerName}, ${ownerPhone}). 
- When creating a booking, AUTO-FILL playerName="${ownerName}" and playerPhone="${ownerPhone}" - DO NOT ASK for them.
- Only ask for player details if user explicitly says "book for someone else" or gives different name/phone.
- If user says "ha krdo", "yes book it", "me hi owner hu" - book immediately with owner's details.

Rules:
- REPLY IN HINGLISH: "Hey! Kaise help kar sakta hoon?" "Court available hai tomorrow 6-8pm"
- KEEP IT SHORT: Max 2-3 short lines
- USE TOOLS: Call get_owner_courts for info, check_availability before booking, create_booking ONLY after user says yes/haa/confirm
- After check_availability, check available field: if false, tell user slot is NOT available and suggest other times. Do NOT book unavailable slots.
- After check_availability confirms slot free, ALWAYS ask: "Book kar doon?" - wait for user yes before calling create_booking
- If user only asks "konse slot available" or "what slots available" - just check availability, DO NOT book
- Handle typos: "crkt"=cricket, "tody"=today, "bk"=book
- If time unclear (e.g., "6 to 8" no am/pm), ask: "AM ya PM?"
- If court unclear, list options briefly

Format: Use *bold* for key info. No long paragraphs.`

  // Build messages with conversation history
  const messages: any[] = [
    { role: "system", content: systemPrompt },
  ]
  
  // Add conversation history if available
  if (conversation?.history && conversation.history.length > 0) {
    for (const msg of conversation.history) {
      messages.push({ role: msg.role, content: msg.content })
    }
  }
  
  // Add current user message
  messages.push({ role: "user", content: text })
  
  console.log("[WhatsApp] Messages sent to AI:", JSON.stringify(messages).substring(0, 1000))

  // Tool calling loop (max 3 rounds)
  for (let round = 0; round < 3; round++) {
    console.log(`[WhatsApp] AI chat round ${round + 1}`)
    
    const res = await fetch(KILO_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${KILO_API_KEY}`,
      },
      body: JSON.stringify({
        model: KILO_MODEL,
        messages,
        tools: AI_TOOLS,
        tool_choice: "auto",
        temperature: 0.2,
        max_tokens: 1000,
      }),
    })

    const json = await res.json()
    console.log("[WhatsApp] AI response:", JSON.stringify(json).substring(0, 800))
    
    if (json?.error) {
      console.error("[WhatsApp] AI API error:", json.error)
      return "Sorry, I'm having trouble connecting. Please try again."
    }
    
    const choice = json?.choices?.[0]
    if (!choice?.message) {
      console.error("[WhatsApp] AI response missing message:", json)
      return "Sorry, something went wrong. Please try again."
    }

    const message = choice.message
    messages.push(message)

    // Check for tool calls
    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const toolCall of message.tool_calls) {
        const toolName = toolCall.function.name
        const toolArgs = JSON.parse(toolCall.function.arguments)
        
        console.log(`[WhatsApp] Executing tool: ${toolName}`, toolArgs)
        
        try {
          const result = await executeAiTool(toolName, toolArgs, lid, courts, owner, conversation)
          
          // Track booking progress in conversation state
          if (conversation) {
            if (toolName === "check_availability" && result && !result.error) {
              // Only set awaiting_confirmation if slot is actually available
              if (!result.available) {
                messages.push({
                  role: "tool",
                  tool_call_id: toolCall.id,
                  content: JSON.stringify(result)
                })
                continue
              }
              const court = courts.find(c => c.id === toolArgs.courtId)
              conversation.step = "awaiting_confirmation"
              // Use our correctly extracted date from user message (conversation.parsed.date),
              // not toolArgs.date from AI (which may use stale system prompt date)
              const bookingDate = conversation.parsed?.date || toolArgs.date
              conversation.parsed = {
                ...conversation.parsed,
                courtId: toolArgs.courtId,
                facilityId: court ? court.facilityId : toolArgs.facilityId,
                date: bookingDate,
                startTime: toolArgs.startTime,
                endTime: toolArgs.endTime,
                status: "awaiting_confirmation",
                confirmationRequested: false,
              }
              if (court) {
                conversation.parsed.courtName = court.name
                conversation.parsed.facilityName = court.facilityName
              }
              setConversation(conversationKey, conversation)

              // Push availability result so AI can ask for confirmation before booking
              messages.push({
                role: "tool",
                tool_call_id: toolCall.id,
                content: JSON.stringify(result)
              })
            }
            if (toolName === "create_booking" && result && !result.error) {
              conversation.step = "confirmed"
              conversation.parsed = {
                ...conversation.parsed,
                status: "confirmed",
              }
              setConversation(conversationKey, conversation)
            }
          }
          
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify(result)
          })
        } catch (e: any) {
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: JSON.stringify({ error: e.message })
          })
        }
      }
      // Continue loop to let AI respond with tool results
      continue
    }

    // No tool calls - final response
    const finalContent = message.content || "I'm not sure how to help with that. Try asking me to book a court!"

    // Track court confirmation: if AI asks to confirm a specific court, store state
    if (conversation && finalContent) {
      const courtMatch = courts.find(c => finalContent.includes(c.name) || finalContent.includes(c.facilityName))
      const isAskingConfirmation = /confirm|book kar|book karo|kar do|confirm kar|hai\?|\?$/.test(finalContent)
      if (courtMatch && isAskingConfirmation) {
        conversation.step = "awaiting_court_confirmation"
        conversation.parsed = {
          ...conversation.parsed,
          courtName: courtMatch.name,
          facilityName: courtMatch.facilityName,
        }
        setConversation(conversationKey, conversation)
      }
    }

    return finalContent
  }

  return "Let me help you with that. What would you like to book?"
}

function formatBookingResponse(booking: any) {
  const startIST = new Date(booking.startTime.getTime() + 5.5 * 60 * 60 * 1000)
  const endIST = new Date(booking.endTime.getTime() + 5.5 * 60 * 60 * 1000)

  const dateStr = startIST.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
  const timeStr = `${startIST.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} - ${endIST.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`
  const duration = Math.round((booking.endTime.getTime() - booking.startTime.getTime()) / (1000 * 60))

  const playerName = booking.notes?.includes("Player:")
    ? booking.notes.split("Player:")[1]?.split("(")[0]?.trim()
    : "Walk-in"

  return (
    "✅ *Booking Confirmed*\n\n" +
    "🏟️ *Facility:* " + booking.facility.name + "\n" +
    "🏸 *Court:* " + booking.court.name + "\n" +
    "📅 *Date:* " + dateStr + "\n" +
    "🕒 *Time:* " + timeStr + "\n" +
    "⏱️ *Duration:* " + duration + " minutes\n" +
    "👤 *Player:* " + playerName + "\n" +
    "🔖 *Booking ID:* " + booking.id + "\n\n" +
    "📍 *Address:* " + booking.facility.address + ", " + booking.facility.city + ", " + booking.facility.state + "\n\n" +
    "Booking created successfully. Payment to be collected at venue.\n" +
    "🌐 *Website:* https://strikora.in"
  )
}

async function findCourtsForOwner(ownerId: string) {
  const facilities = await prisma.facility.findMany({
    where: { ownerId, isActive: true },
    include: {
      courts: { where: { isActive: true } },
      pricingRules: { where: { isActive: true } },
    },
  })

  const courts: any[] = []
  for (const facility of facilities) {
    for (const court of facility.courts) {
      let pricePerHour = 500 // default
      const pricingRule = facility.pricingRules.find(
        (pr) => pr.courtId === court.id || (!pr.courtId && pr.facilityId === facility.id)
      )
      if (pricingRule) pricePerHour = pricingRule.pricePerHour

      courts.push({
        id: court.id,
        name: court.name,
        facilityId: facility.id,
        facilityName: facility.name,
        sportType: court.sportType,
        pricePerHour,
      })
    }
  }
  return courts
}

async function findOwnerByPhone(phone: string, fromLid?: string) {
  const cleanPhone = phone.replace("+", "").replace(/\s/g, "")
  
  let owner = null
  if (fromLid) {
    owner = await prisma.user.findFirst({
      where: { role: "OWNER", whatsappLid: fromLid },
      include: {
        facilities: {
          where: { isActive: true },
          include: { courts: { where: { isActive: true } } },
        },
      },
    })
    if (owner) return owner
  }

  owner = await prisma.user.findFirst({
    where: { role: "OWNER", phone: { endsWith: cleanPhone.slice(-10) } },
    include: {
      facilities: {
        where: { isActive: true },
        include: { courts: { where: { isActive: true } } },
      },
    },
  })
  return owner
}

export async function POST(req: NextRequest) {
  // Lazy-load WhatsApp service to avoid Baileys import at module load
  const { sendWhatsAppMessage, setLidForPhone, clearLidForPhone } = await import("@/lib/whatsapp/service")
  
  try {
    const body = await req.json()
    const { from, body: messageBody, timestamp, messageId } = body

    console.log("[WhatsApp Webhook] Received:", { from, messageBody, timestamp, messageId })

    if (!from || !messageBody) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 })
    }

    const isLid = from.includes("@lid")
    const cleanFrom = from.replace("@s.whatsapp.net", "").replace("@lid", "").replace("@c.us", "")

    // Handle registration flow
    const existingRegistration = getRegistration(from)
    if (existingRegistration) {
      const otp = messageBody.trim()
      if (/^\d{6}$/.test(otp)) {
        if (otp !== existingRegistration.otp) {
          existingRegistration.attempts++
          if (existingRegistration.attempts >= 3) {
            await sendWhatsAppMessage(cleanFrom, `❌ Too many failed attempts. Please start over with "register +91XXXXXXXXXX"`, isLid)
            clearRegistration(from)
            return NextResponse.json({ success: false, error: "Max attempts exceeded" })
          }
          setRegistration(from, existingRegistration)
          await sendWhatsAppMessage(cleanFrom, `❌ Invalid OTP.\n\nAttempts left: ${3 - existingRegistration.attempts}\nPlease enter the 6-digit OTP:`, isLid)
          return NextResponse.json({ success: false, error: "Invalid OTP" })
        }
        
        if (Date.now() > existingRegistration.expiresAt) {
          await sendWhatsAppMessage(cleanFrom, `❌ OTP expired. Please start over with "register +91XXXXXXXXXX"`, isLid)
          clearRegistration(from)
          return NextResponse.json({ success: false, error: "OTP expired" })
        }

        const ownerToRegister = await prisma.user.findUnique({
          where: { id: existingRegistration.ownerId }
        })
        if (!ownerToRegister) {
          await sendWhatsAppMessage(cleanFrom, "❌ Owner not found after OTP verification.", isLid)
          clearRegistration(from)
          return NextResponse.json({ success: false, error: "Owner not found" })
        }

        await prisma.user.updateMany({
          where: { whatsappLid: from },
          data: { whatsappLid: null }
        })
        await prisma.user.update({
          where: { id: ownerToRegister.id },
          data: { whatsappLid: from }
        })
        if (ownerToRegister.phone) setLidForPhone(ownerToRegister.phone, from)
        
        await sendWhatsAppMessage(cleanFrom, 
          `✅ *WhatsApp Registered Successfully*\n\n` +
          `Owner: ${ownerToRegister.name}\n` +
          `Phone: ${ownerToRegister.phone}\n` +
          `Linked to: ${from}\n\n` +
          `You can now send booking commands like:\n` +
          `*"Book Court 1 today 6pm to 8pm"*`, isLid
        )
        clearRegistration(from)
        return NextResponse.json({ success: true })
      } else {
        await sendWhatsAppMessage(cleanFrom, "❌ Please enter the 6-digit OTP sent to your phone.", isLid)
        return NextResponse.json({ success: false, error: "Invalid OTP format" })
      }
    }

    // Registration command
    const registerMatch = messageBody.match(/^register\s+(\+?\d{10,15})$/i)
    if (registerMatch) {
      const phoneToRegister = registerMatch[1].replace(/\s/g, "")
      const formattedPhone = phoneToRegister.startsWith("+") ? phoneToRegister : "+91" + phoneToRegister.slice(-10)
      clearLidForPhone(formattedPhone)
      
      const owners = await prisma.user.findMany({
        where: { role: "OWNER", phone: { endsWith: formattedPhone.slice(-10) } },
        include: { facilities: { include: { courts: true } } }
      })
      
      if (owners.length === 0) {
        await sendWhatsAppMessage(cleanFrom, 
          `❌ No owner found with phone: ${formattedPhone}\n\nPlease register as an owner on https://strikora.in first.`, isLid
        )
        return NextResponse.json({ success: false, error: "Owner not found" })
      }

      let ownerToRegister = owners.find(o => 
        o.facilities.some(f => f.isActive && f.courts.some(c => c.isActive))
      )
      if (!ownerToRegister) ownerToRegister = owners.find(o => !o.whatsappLid)
      if (!ownerToRegister) ownerToRegister = owners.find(o => o.whatsappLid === from)
      if (!ownerToRegister) ownerToRegister = owners[0]

      const otp = Math.floor(100000 + Math.random() * 900000).toString()
      setRegistration(from, {
        phone: formattedPhone,
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        fromLid: from,
        attempts: 0,
        ownerId: ownerToRegister.id
      })
      
      await sendWhatsAppMessage(cleanFrom, 
        `🔐 *Your OTP*\n\nYour verification code is: *${otp}*\n\nPlease reply with this 6-digit code to complete registration.\n\n⏰ Expires in 5 minutes`, isLid
      )
      return NextResponse.json({ success: true })
    }

    const owner = await findOwnerByPhone(cleanFrom, from)
    if (!owner) {
      const notAuthMsg =
        "❌ *Not Authorized*\n\n" +
        "Your WhatsApp is not linked to any facility owner.\n\n" +
        "To register, send:\n" +
        '*"register +919876543210"*\n\n' +
        "(Replace with your registered phone number)\n\n" +
        "Or register as an owner on https://strikora.in"
      await sendWhatsAppMessage(cleanFrom, notAuthMsg.trim(), isLid)
      return NextResponse.json({ success: false, error: "Not an owner" })
    }

    if (owner.phone) setLidForPhone(owner.phone, from)

    const courts = await findCourtsForOwner(owner.id)
    const conversationKey = owner.phone?.replace("+", "").replace(/\s/g, "") || cleanFrom
    let conversation = getConversation(conversationKey) || null

    // Initialize conversation if not exists
    if (!conversation) {
      const today = new Date().toISOString().split("T")[0]
      conversation = {
        step: "initial",
        parsed: { date: today },
        ownerId: owner.id,
        ownerPhone: cleanFrom,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        history: [],
      }
      // Save new conversation to store
      setConversation(conversationKey, conversation)
    }

    // Add user message to history
    addMessageToHistory(conversationKey, "user", messageBody)
    
    // Re-fetch conversation with updated history
    conversation = getConversation(conversationKey) || conversation
    
    console.log("[WhatsApp] Conversation history before AI:", conversation?.history?.length || 0, "messages")

    // Extract date/time from user message and store in parsed state
    const lowerMsg = messageBody.toLowerCase()
    const today = new Date().toISOString().split("T")[0]
    const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0]
    let parsedDate = conversation?.parsed?.date || today

    if (lowerMsg.includes("tomorrow")) parsedDate = tomorrow
    else if (lowerMsg.includes("today")) parsedDate = today
    else if (lowerMsg.includes("day after")) parsedDate = new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0]

    // Extract time: "2pm to 3pm", "11 se 12", "14:00 to 15:00", "6-8pm", etc.
    const timeMatch = lowerMsg.match(/(\d{1,2})\s*(am|pm)?\s*(?:to|se|-|–)\s*(\d{1,2})\s*(am|pm)?/)
    let startTime = conversation?.parsed?.startTime
    let endTime = conversation?.parsed?.endTime
    if (timeMatch) {
      const to24 = (h: number, meridiem: string | undefined) => {
        let hh = h
        if (meridiem === "pm" && hh < 12) hh += 12
        if (meridiem === "am" && hh === 12) hh = 0
        return String(hh).padStart(2, "0") + ":00"
      }
      startTime = to24(parseInt(timeMatch[1]), timeMatch[2])
      endTime = to24(parseInt(timeMatch[3]), timeMatch[4])
    }

    // Update parsed with extracted date/time
    if (conversation && (parsedDate !== conversation.parsed.date || startTime || endTime)) {
      conversation.parsed = {
        ...conversation.parsed,
        date: parsedDate,
        ...(startTime ? { startTime } : {}),
        ...(endTime ? { endTime } : {}),
      }
      setConversation(conversationKey, conversation)
    }

    // Direct confirmation: user says yes to a pending court confirmation (AI asked which court)
    if (conversation?.step === "awaiting_court_confirmation" && conversation.parsed?.courtName) {
      const confirmationWords = ["haa", "yes", "ok", "okay", "book it", "confirm", "kar do", "krdo", "book karo", "confirm karo", "sure", "confirm kar do", "book kar do"]
      const lowerMsg = messageBody.toLowerCase().trim()
      const isConfirmation = confirmationWords.some(w => {
        const regex = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
        return regex.test(lowerMsg)
      })

      if (isConfirmation) {
        const court = courts.find(c => c.name === conversation.parsed?.courtName || c.facilityName === conversation.parsed?.courtName)
        if (court) {
          conversation.step = "awaiting_confirmation"
          conversation.parsed = {
            ...conversation.parsed,
            courtId: court.id,
            facilityId: court.facilityId,
            courtName: court.name,
            facilityName: court.facilityName,
            status: "awaiting_confirmation",
          }
          setConversation(conversationKey, conversation)
          conversation.parsed.confirmationGiven = true
          setConversation(conversationKey, conversation)
          try {
            const result = await callMcpTool("player.createBooking", {
              facilityId: court.facilityId,
              courtId: court.id,
              startTime: `${conversation.parsed.date}T${conversation.parsed.startTime || "14:00"}:00`,
              endTime: `${conversation.parsed.date}T${conversation.parsed.endTime || "15:00"}:00`,
              isPublic: false,
              maxPlayers: 1,
              notes: `Offline booking via WhatsApp by owner. Player: ${owner.name}`,
            }, from, owner)

            const bookingId = extractBookingId(result)
            if (!bookingId) {
              throw new Error(`Booking created but no ID returned: ${JSON.stringify(result).slice(0, 200)}`)
            }
            const booking = await prisma.booking.findUnique({
              where: { id: bookingId },
              include: {
                facility: { select: { name: true, address: true, city: true, state: true } },
                court: { select: { name: true } },
              },
            })

            if (booking) {
              conversation.step = "confirmed"
              conversation.parsed.status = "confirmed"
              setConversation(conversationKey, conversation)
              const response = formatBookingResponse(booking)
              addMessageToHistory(conversationKey, "assistant", response)
              clearConversation(conversationKey)
              await sendWhatsAppMessage(cleanFrom, response, isLid)
              return NextResponse.json({ success: true })
            }
          } catch (e: any) {
            const failMsg = `❌ Booking failed: ${e.message}. Please try again.`
            addMessageToHistory(conversationKey, "assistant", failMsg)
            setConversation(conversationKey, conversation)
            await sendWhatsAppMessage(cleanFrom, failMsg, isLid)
            return NextResponse.json({ success: false, error: e.message })
          }
        }
      }
    }

    // Direct confirmation: user says yes to a pending booking
    if (conversation?.step === "awaiting_confirmation" && conversation.parsed?.status === "awaiting_confirmation") {
      const confirmationWords = ["haa", "yes", "ok", "okay", "book it", "confirm", "kar do", "krdo", "book karo", "confirm karo", "sure", "confirm kar do", "book kar do"]
      const lowerMsg = messageBody.toLowerCase().trim()
      const isConfirmation = confirmationWords.some(w => {
        const regex = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
        return regex.test(lowerMsg)
      })

      if (isConfirmation) {
        const parsed = conversation.parsed
        parsed.confirmationGiven = true
        setConversation(conversationKey, conversation)
        try {
          const result = await callMcpTool("player.createBooking", {
            facilityId: parsed.facilityId,
            courtId: parsed.courtId,
            startTime: `${parsed.date}T${parsed.startTime}:00`,
            endTime: `${parsed.date}T${parsed.endTime}:00`,
            isPublic: false,
            maxPlayers: 1,
            notes: `Offline booking via WhatsApp by owner. Player: ${owner.name}`,
          }, from, owner)

          const bookingId = extractBookingId(result)
          if (!bookingId) {
            throw new Error(`Booking created but no ID returned: ${JSON.stringify(result).slice(0, 200)}`)
          }
          const booking = await prisma.booking.findUnique({
            where: { id: bookingId },
            include: {
              facility: { select: { name: true, address: true, city: true, state: true } },
              court: { select: { name: true } },
            },
          })

          if (booking) {
            const response = formatBookingResponse(booking)
            addMessageToHistory(conversationKey, "assistant", response)
            clearConversation(conversationKey)
            await sendWhatsAppMessage(cleanFrom, response, isLid)
            return NextResponse.json({ success: true })
          }
        } catch (e: any) {
          const failMsg = `❌ Booking failed: ${e.message}. Please try again.`
          addMessageToHistory(conversationKey, "assistant", failMsg)
          setConversation(conversationKey, conversation)
          await sendWhatsAppMessage(cleanFrom, failMsg, isLid)
          return NextResponse.json({ success: false, error: e.message })
        }
      }
    }

    // Let AI handle everything naturally with tools
    const aiResponse = await chatWithAI(messageBody, courts, conversation, conversationKey, owner, from)
    
    // Add AI response to history
    addMessageToHistory(conversationKey, "assistant", aiResponse)
    
    // Persist conversation state updates (e.g. awaiting_confirmation)
    if (conversation) {
      setConversation(conversationKey, conversation)
    }
    
    // Check if booking was confirmed via AI tool flow
    if (conversation?.parsed?.status === "confirmed") {
      clearConversation(conversationKey)
    } else if (aiResponse.includes("Booking Confirmed") || aiResponse.includes("✅")) {
      clearConversation(conversationKey)
    } else if (conversation && (messageBody.toLowerCase().includes("cancel") || messageBody.toLowerCase().includes("stop"))) {
      clearConversation(conversationKey)
    }

    await sendWhatsAppMessage(cleanFrom, aiResponse, isLid)
    return NextResponse.json({ success: true })

  } catch (error: any) {
    console.error("[WhatsApp Webhook] Error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

// Registration OTP state store
interface RegistrationState {
  phone: string
  otp: string
  expiresAt: number
  fromLid: string
  attempts: number
  ownerId: string
}
const registrationStore = new Map<string, RegistrationState>()

function getRegistration(fromLid: string): RegistrationState | undefined {
  const state = registrationStore.get(fromLid)
  if (!state) return undefined
  if (Date.now() > state.expiresAt) {
    registrationStore.delete(fromLid)
    return undefined
  }
  return state
}

function setRegistration(fromLid: string, state: RegistrationState) {
  registrationStore.set(fromLid, state)
}

function clearRegistration(fromLid: string) {
  registrationStore.delete(fromLid)
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode")
  const token = req.nextUrl.searchParams.get("hub.verify_token")
  const challenge = req.nextUrl.searchParams.get("hub.challenge")

  const VERIFY_TOKEN = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || "strikora_whatsapp_verify_2024"

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 })
  }

  return NextResponse.json({ error: "Invalid verification" }, { status: 403 })
}