import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export default function DemoPage() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
            <div className="w-full max-w-md text-center space-y-6 bg-white p-8 rounded-xl shadow-lg border">
                <div className="flex items-center justify-center gap-2 font-bold text-3xl tracking-tight text-primary">
                    <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={48} height={48} className="object-contain" style={{ height: '48px', width: 'auto' }} />
                    <span>myEduportal</span>
                </div>
                <h2 className="mt-8 text-3xl font-bold tracking-tight text-slate-900">Experience MyEduPortal</h2>
                <p className="mt-2 text-sm text-muted-foreground">Choose a mock persona below to experience the platform</p>
                <div className="space-y-3 pt-4">
                    <Button variant="outline" className="w-full h-12 justify-center text-base" asChild>
                        <Link href="/admin">Login as School Admin (Principal)</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-12 justify-center text-base" asChild>
                        <Link href="/teacher">Login as Teacher</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-12 justify-center text-base" asChild>
                        <Link href="/student">Login as Student</Link>
                    </Button>
                    <Button variant="outline" className="w-full h-12 justify-center text-base text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700 mt-4" asChild>
                        <Link href="/super">Login as MyEduPortal Super Admin</Link>
                    </Button>
                </div>
                <div className="pt-6">
                    <Link href="/" className="text-sm font-medium text-primary hover:underline">
                        &larr; Back to Home
                    </Link>
                </div>
            </div>
        </div>
    );
}
