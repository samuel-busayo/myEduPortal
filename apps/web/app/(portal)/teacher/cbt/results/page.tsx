import { redirect } from "next/navigation";

export default async function TeacherCBTResultsPage({
    searchParams
}: {
    searchParams: Promise<{ [key: string]: string | undefined }>;
}) {
    const params = await searchParams;
    const urlParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
        if (value) urlParams.set(key, value);
    }
    urlParams.set("tab", "results");
    redirect(`/teacher/cbt?${urlParams.toString()}`);
}
