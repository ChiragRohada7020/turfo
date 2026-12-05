let onMessageCallback: ((from: string, body: string, messageId: string, timestamp: number) => Promise<void>) | null = null

export function onWhatsAppMessage(cb: (from: string, body: string, messageId: string, timestamp: number) => Promise<void>) {
  onMessageCallback = cb
}

export function getOnMessageCallback() {
  return onMessageCallback
}