"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2 } from "lucide-react"

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    const res = await signIn("credentials", { email, password, redirect: false })
    if (res?.error) {
      setError("Invalid admin credentials")
      setLoading(false)
      return
    }
    router.push("/admin")
  }

  return (
    <div className="min-h-screen bg-[#070d12] flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#131C2E] p-8">
        <h1 className="text-2xl font-black text-white mb-2">Admin Login</h1>
        <p className="text-sm text-slate-400 mb-6">Sign in to access the admin dashboard.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-slate-300">Email</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="bg-[#182238] border-white/10 text-white" />
          </div>
          <div>
            <Label className="text-slate-300">Password</Label>
            <Input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required className="bg-[#182238] border-white/10 text-white" />
          </div>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full bg-orange-400 font-bold text-black hover:bg-orange-300">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Sign In
          </Button>
        </form>
      </div>
    </div>
  )
}
