"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Loader2 } from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { trpc } from "@/lib/trpc"

const ADMIN_PHONE = "+917020880419"

export default function AdminLoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<"send" | "otp">("send")
  const [otp, setOtp] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const sendOTP = trpc.auth.sendLoginOTP.useMutation({
    onSuccess: () => {
      toast({ title: "OTP Sent", description: "OTP sent on WhatsApp to admin number." })
      setStep("otp")
    },
    onError: (e) => toast({ title: "Error", description: e.message, variant: "destructive" }),
  })

  const handleSend = async () => {
    setIsLoading(true)
    sendOTP.mutate({ phone: ADMIN_PHONE })
    setIsLoading(false)
  }

  const handleVerify = async () => {
    setIsLoading(true)
    // Use next-auth signIn via phone provider
    const { signIn } = await import("next-auth/react")
    const result = await signIn("phone", { phone: ADMIN_PHONE, otp, role: "ADMIN", redirect: false })
    setIsLoading(false)
    if (result?.error) {
      toast({ title: "Error", description: result.error, variant: "destructive" })
      return
    }
    router.push("/admin")
  }

  return (
    <div className="min-h-screen bg-[#070d12] flex items-center justify-center px-4">
      <Card className="w-full max-w-md bg-[#131C2E] border-white/10">
        <CardContent className="p-8">
          <h1 className="text-2xl font-black text-white mb-2">Admin Login</h1>
          <p className="text-sm text-slate-400 mb-6">OTP will be sent to the registered admin number.</p>
          {step === "send" ? (
            <Button onClick={handleSend} disabled={sendOTP.isPending} className="w-full bg-orange-400 font-bold text-black hover:bg-orange-300">
              {sendOTP.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Send OTP on WhatsApp
            </Button>
          ) : (
            <div className="space-y-4">
              <div>
                <Label className="text-slate-300">Enter OTP</Label>
                <Input value={otp} onChange={(e) => setOtp(e.target.value)} className="bg-[#182238] border-white/10 text-white" />
              </div>
              <Button onClick={handleVerify} disabled={isLoading} className="w-full bg-orange-400 font-bold text-black hover:bg-orange-300">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} Verify & Sign In
              </Button>
              <Button variant="ghost" onClick={() => setStep("send")} className="w-full text-slate-400">Resend OTP</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
