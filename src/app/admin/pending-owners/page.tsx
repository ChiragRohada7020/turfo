"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"

export default function PendingOwnersPage() {
  const { data: session } = useSession()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [page, setPage] = useState(1)
  const { data, isLoading, refetch } = trpc.admin.users.useQuery({ page, limit: 50, role: "OWNER" })
  const verify = trpc.admin.verifyOwner.useMutation({ onSuccess: () => refetch() })

  const pending = (data?.users || []).filter((u: any) => !u.isVerified)

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} mobileOpen={sidebarOpen} onMobileOpenChange={setSidebarOpen} />
      <div className="min-h-screen md:pl-[262px]">
        <div className="p-4 sm:p-6">
          <h1 className="text-2xl font-bold mb-4">Pending Owners</h1>
          <Card className="bg-[#131C2E] border-white/10">
            <CardContent className="p-4">
              {isLoading && <p className="text-slate-400">Loading...</p>}
              <div className="space-y-3">
                {pending.map((u: any) => (
                  <div key={u.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#182238] p-3">
                    <div>
                      <p className="font-semibold text-white">{u.name || "-"}</p>
                      <p className="text-xs text-slate-400">{u.email || "-"} · {u.phone || "-"}</p>
                      <Badge className="mt-1 bg-yellow-500/20 text-yellow-400">Pending</Badge>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-green-500 text-white" disabled={verify.isPending} onClick={() => verify.mutate({ userId: u.id, action: "VERIFY" })}>Approve</Button>
                      <Button size="sm" variant="outline" className="border-red-500/30 text-red-400" disabled={verify.isPending} onClick={() => verify.mutate({ userId: u.id, action: "REJECT" })}>Reject</Button>
                    </div>
                  </div>
                ))}
                {pending.length === 0 && !isLoading && <p className="text-slate-400 text-sm">No pending owners.</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
