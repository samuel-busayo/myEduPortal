import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export default function DemoPage() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
            <div className="w-full max-w-md text-center space-y-8 bg-white p-8 rounded-xl shadow-lg border h-[95vh] flex flex-col items-center justify-center relative">
                <div className="flex flex-col items-center justify-center gap-4">
                    <div className="flex items-center gap-2 font-bold text-3xl tracking-tight text-primary">
                        <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={48} height={48} className="object-contain" style={{ height: '48px', width: 'auto' }} />
                        <span>myEduportal</span>
                    </div>
                    <h2 className="text-3xl font-bold tracking-tight text-slate-900 mt-4">Experience MyEduPortal</h2>
                    <p className="text-sm text-muted-foreground">Choose a mock persona below to experience the platform</p>
                </div>

                <div className="w-full space-y-4 pt-4">
                    <Button variant="outline" className="w-full h-10 justify-center text-base font-semibold border-slate-200 hover:bg-slate-50 transition-colors" asChild>
                        <Link href="/demo-login">Login as School Admin (Principal)</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-10 justify-center text-base font-semibold border-slate-200 hover:bg-slate-50 transition-colors" asChild>
                        <Link href="/demo-login">Login as Teacher</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-10 justify-center text-base font-semibold border-slate-200 hover:bg-slate-50 transition-colors" asChild>
                        <Link href="/demo-login">Login as Class Teacher</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-10 justify-center text-base font-semibold border-slate-200 hover:bg-slate-50 transition-colors" asChild>
                        <Link href="/demo-login">Login as Student</Link>
                    </Button>
                </div>
                
                <div className="absolute bottom-10 left-0 right-0 mt-4">
                    <Link href="/" className="text-sm font-medium text-primary hover:underline">
                        &larr; Back to Home
                    </Link>
                </div>
            </div>
        </div>
    );
}
