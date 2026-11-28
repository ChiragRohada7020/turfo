"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"

export default function OfferAiInstructionsPage() {
  const { data: session } = useSession()
  const [direct, setDirect] = useState("")
  const [avail, setAvail] = useState("")
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState("")

  useEffect(() => {
    fetch("/api/admin/offer-ai-instructions").then((r) => r.json()).then((d) => {
      setDirect(d.direct || "")
      setAvail(d.avail || "")
    })
  }, [])

  const save = async () => {
    setSaving(true)
    const res = await fetch("/api/admin/offer-ai-instructions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direct, avail }) })
    setSaving(false)
    setMsg(res.ok ? "Saved" : "Error")
    setTimeout(() => setMsg(""), 2000)
  }

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} />
      <div className="min-h-screen md:pl-[262px] p-6">
        <h1 className="text-2xl font-bold mb-6">Offer AI Instructions</h1>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Direct Offers (distributed to players)</h2>
            <Textarea value={direct} onChange={(e) => setDirect(e.target.value)} placeholder="Write instructions AI should follow to distribute direct offers to players..." className="min-h-[200px] bg-[#131C2E] border-white/10 text-white" />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-semibold">Avail Offers (tasks to unlock)</h2>
            <Textarea value={avail} onChange={(e) => setAvail(e.target.value)} placeholder="Write instructions AI should use to give avail offers to players..." className="min-h-[200px] bg-[#131C2E] border-white/10 text-white" />
          </div>
        </div>
        <div className="mt-6 flex items-center gap-3">
          <Button onClick={save} disabled={saving} className="bg-orange-400 text-black font-bold">{saving ? "Saving..." : "Save"}</Button>
          {msg && <span className="text-sm text-slate-400">{msg}</span>}
        </div>
      </div>
    </div>
  )
}
EOF