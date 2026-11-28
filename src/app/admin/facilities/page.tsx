"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Sidebar } from "@/components/layout/Sidebar"
import { useSession } from "next-auth/react"
import { Badge } from "@/components/ui/badge"

export default function AdminFacilitiesPage() {
  const { data: session } = useSession()
  const [page, setPage] = useState(1)
  const { data, isLoading } = trpc.admin.facilities.useQuery({ page, limit: 20 })
  const { data: activeData } = trpc.admin.facilities.useQuery({ page: 1, limit: 1, isActive: true })
  const { data: inactiveData } = trpc.admin.facilities.useQuery({ page: 1, limit: 1, isActive: false })

  return (
    <div className="min-h-screen bg-[#070d12] text-white">
      <Sidebar session={session} />
      <div className="min-h-screen md:pl-[262px] p-4 sm:p-6">
      <h1 className="text-2xl font-bold mb-4">Facilities</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Total Facilities</p>
          <p className="text-2xl font-black text-orange-400">{data?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Active</p>
          <p className="text-2xl font-black text-green-400">{activeData?.total ?? 0}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-[#131C2E] p-4">
          <p className="text-xs text-slate-400">Inactive</p>
          <p className="text-2xl font-black text-red-400">{inactiveData?.total ?? 0}</p>
        </div>
      </div>
      <Card className="bg-[#131C2E] border-white/10">
        <CardContent className="p-3 sm:p-4">
          {isLoading && <p className="text-slate-400">Loading...</p>}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-slate-400">
                <tr>
                  <th className="text-left py-2">Name</th>
                  <th className="text-left py-2">City</th>
                  <th className="text-left py-2">Owner</th>
                  <th className="text-left py-2">Active</th>
                  <th className="text-left py-2">Courts</th>
                  <th className="text-left py-2">Bookings</th>
                </tr>
              </thead>
              <tbody>
                {(data?.facilities || []).map((f: any) => (
                  <tr key={f.id} className="border-t border-white/5">
                    <td className="py-2">{f.name}</td>
                    <td className="py-2">{f.city}</td>
                    <td className="py-2">{f.owner?.name || "-"}</td>
                    <td className="py-2">{f.isActive ? "Yes" : "No"}</td>
                    <td className="py-2">{f._count?.courts ?? 0}</td>
                    <td className="py-2">{f._count?.bookings ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden space-y-3">
            {(data?.facilities || []).map((f: any) => (
              <div key={f.id} className="rounded-xl border border-white/10 bg-[#182238] p-3">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-white">{f.name}</p>
                  <Badge className={f.isActive ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>{f.isActive ? "Active" : "Inactive"}</Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1">{f.city}, {f.state}</p>
                <p className="text-xs text-slate-400">Owner: {f.owner?.name || "-"}</p>
                <p className="text-xs text-slate-500 mt-1">Courts: {f._count?.courts ?? 0} · Bookings: {f._count?.bookings ?? 0}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="border-white/10 text-white">Prev</Button>
            <span className="text-xs text-slate-400">Page {data?.page || 1} of {data?.totalPages || 1}</span>
            <Button size="sm" variant="outline" disabled={page >= (data?.totalPages || 1)} onClick={() => setPage((p) => p + 1)} className="border-white/10 text-white">Next</Button>
          </div>
        </CardContent>
      </Card>
    </div>
    </div>
  )
}
