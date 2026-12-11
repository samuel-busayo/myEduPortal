import { NextResponse } from "next/server";
import {
    cleanCbtSubdomainParam,
    resolveWebCbtSchoolMetadata,
} from "@/lib/cbt-web-auth";

export async function GET(
    _req: Request,
    context: { params: Promise<{ subdomain: string }> }
) {
    try {
        const { subdomain } = await context.params;
        const cleanSub = cleanCbtSubdomainParam(subdomain);
        if (!cleanSub) {
            return NextResponse.json(
                { error: "Please enter your School ID." },
                { status: 400 }
            );
        }

        const resolved = await resolveWebCbtSchoolMetadata(cleanSub);
        if (!resolved.ok) {
            return NextResponse.json(
                { error: resolved.error },
                { status: resolved.status }
            );
        }

        return NextResponse.json(resolved.schoolConfig, { status: 200 });
    } catch (error) {
        console.error("[cbt/web/provision GET] Error:", error);
        return NextResponse.json(
            { error: "Unable to resolve school configuration." },
            { status: 500 }
        );
    }
}

