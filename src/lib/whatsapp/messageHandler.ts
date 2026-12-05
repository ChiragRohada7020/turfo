import { onWhatsAppMessage } from "@/lib/whatsapp/callbackRegistry"

function extractPhoneFromJid(jid: string): string {
  return jid.replace("@s.whatsapp.net", "").replace("@lid", "").replace("@c.us", "")
}

async function forwardToWebhook(from: string, body: string, messageId: string, timestamp: number) {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    console.log("[WhatsApp] Forwarding to webhook:", { from, body, messageId, timestamp, baseUrl })
    const response = await fetch(`${baseUrl}/api/whatsapp/webhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        body,
        messageId,
        timestamp,
      }),
    })
    const result = await response.json()
    console.log("[WhatsApp] Webhook response:", result)
  } catch (error) {
    console.error("[WhatsApp] Failed to forward to webhook:", error)
  }
}

onWhatsAppMessage(async (from, body, messageId, timestamp) => {
  console.log("[WhatsApp] Incoming message:", { from, body, messageId, timestamp })
  await forwardToWebhook(from, body, messageId, timestamp)
})