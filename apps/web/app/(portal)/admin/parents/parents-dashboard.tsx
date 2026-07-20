"use client";

import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ParentsTable } from "./parents-table";
import { CopyLinkWidget } from "./copy-link-widget";
import { Users, Link as LinkIcon, Send, Megaphone, Loader2, Calendar, FileText, CheckCircle2 } from "lucide-react";
import { sendParentMessage } from "@/app/actions/parent-messages";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

interface ParentsDashboardProps {
    parents: any[];
    parentRegUrl: string;
    broadcasts: any[];
}

export function ParentsDashboard({ parents, parentRegUrl, broadcasts }: ParentsDashboardProps) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<"directory" | "broadcast">("directory");
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [isSending, setIsSending] = useState(false);

    const handleSendBroadcast = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !content.trim()) {
            toast.error("Please fill in both title and content fields.");
            return;
        }

        setIsSending(true);
        const res = await sendParentMessage({ title, content });
        setIsSending(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Broadcast message successfully sent to all parents!");
            setTitle("");
            setContent("");
            router.refresh();
        }
    };

    return (
        <div className="space-y-6">
            {/* Custom Tab Navigation */}
            <div className="flex border-b border-slate-200">
                <button
                    onClick={() => setActiveTab("directory")}
                    className={`py-3 px-6 text-sm font-black uppercase tracking-wider border-b-2 transition-all gap-2 flex items-center ${
                        activeTab === "directory"
                            ? "border-primary text-primary"
                            : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                >
                    <Users className="h-4 w-4" /> Parents Directory
                </button>
                <button
                    onClick={() => setActiveTab("broadcast")}
                    className={`py-3 px-6 text-sm font-black uppercase tracking-wider border-b-2 transition-all gap-2 flex items-center ${
                        activeTab === "broadcast"
                            ? "border-primary text-primary"
                            : "border-transparent text-slate-400 hover:text-slate-600"
                    }`}
                >
                    <Megaphone className="h-4 w-4" /> Send Announcement
                </button>
            </div>

            {activeTab === "directory" ? (
                <div className="space-y-6 animate-in fade-in duration-300">
                    {/* Registration Link Widget */}
                    <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl bg-white text-slate-900">
                        <CardHeader className="border-b bg-slate-50/50 px-6 py-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                                    <LinkIcon className="h-4 w-4" />
                                </div>
                                <CardTitle className="text-sm font-bold text-slate-900">
                                    Parent Registration Link
                                </CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="px-6 py-5 space-y-3">
                            <p className="text-xs font-semibold text-slate-500 leading-normal">
                                Share this unique link with parents to let them automatically sign up and link their dashboard to their children's accounts:
                            </p>
                            <CopyLinkWidget link={parentRegUrl} />
                        </CardContent>
                    </Card>

                    {/* Directory Card */}
                    <Card className="shadow-sm border-slate-200 overflow-hidden rounded-2xl bg-white text-slate-900">
                        <CardHeader className="border-b bg-slate-50/50 px-6 py-5">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 text-primary rounded-xl">
                                    <Users className="h-4.5 w-4.5" />
                                </div>
                                <CardTitle className="text-md font-bold text-slate-900">
                                    Registered Parents Directory <span className="text-slate-400 font-normal text-sm ml-1.5">({parents.length})</span>
                                </CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0 bg-white">
                            <ParentsTable parents={parents} />
                        </CardContent>
                    </Card>
                </div>
            ) : (
                <div className="grid gap-6 lg:grid-cols-3 animate-in fade-in duration-300">
                    {/* Send Broadcast form */}
                    <div className="lg:col-span-1 space-y-6">
                        <Card className="shadow-sm border-slate-200 rounded-2xl bg-white text-slate-900">
                            <CardHeader className="border-b bg-slate-50/50 px-6 py-4">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <Send className="h-4.5 w-4.5 text-primary" /> Send New Message
                                </CardTitle>
                                <CardDescription className="text-xs">Broadcast a customized portal notification to all parents.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6">
                                <form onSubmit={handleSendBroadcast} className="space-y-4">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Message Title</Label>
                                        <Input
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            placeholder="e.g. Mid-Term Assessment Notification"
                                            className="rounded-xl h-11"
                                            disabled={isSending}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-bold uppercase tracking-widest text-slate-400">Content / Message Body</Label>
                                        <textarea
                                            value={content}
                                            onChange={(e) => setContent(e.target.value)}
                                            placeholder="Write your customized message here..."
                                            className="w-full min-h-[140px] p-3 text-sm bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 disabled:bg-slate-50 disabled:text-slate-500"
                                            disabled={isSending}
                                            required
                                        />
                                    </div>

                                    <Button
                                        type="submit"
                                        disabled={isSending}
                                        className="w-full h-11 font-bold rounded-2xl gap-2 shadow-sm uppercase tracking-wider text-xs"
                                    >
                                        {isSending ? (
                                            <><Loader2 className="h-4 w-4 animate-spin" /> Broadcasting...</>
                                        ) : (
                                            <><Megaphone className="h-4 w-4" /> Send Announcement</>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Broadcast History */}
                    <div className="lg:col-span-2">
                        <Card className="shadow-sm border-slate-200 rounded-2xl bg-white text-slate-900 h-full flex flex-col">
                            <CardHeader className="border-b bg-slate-50/50 px-6 py-4">
                                <CardTitle className="text-base font-bold flex items-center gap-2">
                                    <FileText className="h-4.5 w-4.5 text-primary" /> Sent Announcements History
                                </CardTitle>
                                <CardDescription className="text-xs">History of all broadcasted notifications sent to parents.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-6 flex-1 overflow-y-auto max-h-[500px] custom-scrollbar">
                                {broadcasts.length > 0 ? (
                                    <div className="space-y-4">
                                        {broadcasts.map((msg) => (
                                            <div key={msg.id} className="p-4 border border-slate-150 rounded-2xl bg-slate-50/30 space-y-2 hover:bg-slate-50/70 transition-colors">
                                                <div className="flex items-center justify-between">
                                                    <h4 className="text-sm font-bold text-slate-900">{msg.title}</h4>
                                                    <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5 shrink-0">
                                                        <Calendar className="h-3.5 w-3.5" />
                                                        {new Date(msg.createdAt).toLocaleDateString(undefined, {
                                                            month: "short",
                                                            day: "numeric",
                                                            year: "numeric"
                                                        })}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed font-semibold">
                                                    {msg.content}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-20 text-slate-400 italic text-sm">
                                        No broadcast announcements sent yet. Use the form to send your first message.
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </div>
            )}
        </div>
    );
}
