import { redirect } from "next/navigation";

export default async function WebCbtEntryPage({
    searchParams,
}: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const params = await searchParams;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params || {})) {
        if (typeof v === "string") qs.set(k, v);
    }
    const query = qs.toString();
    redirect(query ? `/cbt-app/index.html?${query}` : "/cbt-app/index.html");
}

