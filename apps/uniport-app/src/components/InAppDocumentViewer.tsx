import { useEffect, useState } from "react";
import { RichFilePreviewCanvas } from "./RichFilePreviewCanvas";
import { Download, ExternalLink, FileText, Loader2, Pin, X, CheckCircle2, AlertCircle } from "lucide-react";
import { saveDocumentInSuite } from "../lib/inAppBrowser";
import { getOrCacheDocumentBlob } from "../lib/offlineFiles";
import { unifiedDb } from "../lib/unifiedDb";

export interface DocumentViewerItem {
    title: string;
    subtitle?: string;
    filename: string;
    mimeType: string;
    blob?: Blob | null;
    url?: string | null;
    offlineBlobId?: string;
    offlineScope?: string;
}

interface InAppDocumentViewerProps {
    document: DocumentViewerItem | null;
    onClose: () => void;
    onFetchBlob?: () => Promise<Blob>;
}

export function InAppDocumentViewer({
    document: doc,
    onClose,
    onFetchBlob,
}: InAppDocumentViewerProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [resolvedBlob, setResolvedBlob] = useState<Blob | null>(null);
    const [objectUrl, setObjectUrl] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [savedMsg, setSavedMsg] = useState<string | null>(null);
    const [offlineStatus, setOfflineStatus] = useState<"none" | "cached" | "pinned">("none");

    useEffect(() => {
        if (!doc) {
            setResolvedBlob(null);
            setObjectUrl(null);
            setError(null);
            setSavedMsg(null);
            setOfflineStatus("none");
            return;
        }

        let cancelled = false;
        let createdUrl: string | null = null;

        async function prepare() {
            setError(null);
            setSavedMsg(null);
            setOfflineStatus("none");
            if (doc?.blob) {
                createdUrl = URL.createObjectURL(doc.blob);
                setResolvedBlob(doc.blob);
                setObjectUrl(createdUrl);
                return;
            }
            if (doc?.offlineBlobId && onFetchBlob) {
                setLoading(true);
                try {
                    const cachedRes = await getOrCacheDocumentBlob({
                        blobId: doc.offlineBlobId,
                        scope: doc.offlineScope || "shared",
                        fileName: doc.filename,
                        mimeType: doc.mimeType,
                        fetcher: onFetchBlob,
                    });
                    if (cancelled) return;
                    const rec = await unifiedDb.getBlob(doc.offlineBlobId).catch(() => null);
                    setOfflineStatus(rec?.pinned ? "pinned" : rec ? "cached" : "none");
                    createdUrl = URL.createObjectURL(cachedRes.blob);
                    setResolvedBlob(cachedRes.blob);
                    setObjectUrl(createdUrl);
                } catch (err: any) {
                    if (!cancelled) {
                        setError(err?.message || "Failed to load document preview");
                    }
                } finally {
                    if (!cancelled) setLoading(false);
                }
                return;
            }
            if (onFetchBlob) {
                setLoading(true);
                try {
                    const blob = await onFetchBlob();
                    if (cancelled) return;
                    createdUrl = URL.createObjectURL(blob);
                    setResolvedBlob(blob);
                    setObjectUrl(createdUrl);
                } catch (err: any) {
                    if (!cancelled) {
                        setError(err?.message || "Failed to load document preview");
                    }
                } finally {
                    if (!cancelled) setLoading(false);
                }
                return;
            }
            if (doc?.url) {
                setObjectUrl(doc.url);
            }
        }

        void prepare();

        return () => {
            cancelled = true;
            if (createdUrl) {
                URL.revokeObjectURL(createdUrl);
            }
        };
    }, [doc, onFetchBlob]);

    if (!doc) return null;

    const handleSave = async () => {
        setSaving(true);
        setSavedMsg(null);
        setError(null);
        try {
            let blobToSave = resolvedBlob;
            if (!blobToSave && onFetchBlob) {
                blobToSave = await onFetchBlob();
                setResolvedBlob(blobToSave);
            }
            if (!blobToSave && objectUrl) {
                const res = await fetch(objectUrl);
                blobToSave = await res.blob();
            }
            if (!blobToSave) {
                throw new Error("Document content is not ready to save yet");
            }
            const saved = await saveDocumentInSuite({
                filename: doc.filename,
                blob: blobToSave,
                mimeType: doc.mimeType,
            });
            setSavedMsg(
                saved.savedPath
                    ? `Saved to ${saved.savedPath}`
                    : "Downloaded to your device Downloads folder"
            );
        } catch (err: any) {
            setError(err?.message || "Could not save document");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950/90 backdrop-blur-sm text-slate-100">
            <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-slate-900/95">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-white truncate">{doc.title}</h3>
                        {doc.subtitle && (
                            <p className="text-xs text-slate-400 truncate">{doc.subtitle}</p>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    {doc.offlineBlobId && offlineStatus !== "none" && (
                        <button
                            type="button"
                            onClick={async () => {
                                if (!doc.offlineBlobId) return;
                                const nextPin = offlineStatus !== "pinned";
                                await unifiedDb.setBlobPinned(doc.offlineBlobId, nextPin);
                                setOfflineStatus(nextPin ? "pinned" : "cached");
                                setSavedMsg(
                                    nextPin
                                        ? "Pinned permanently for offline reading in UniPort."
                                        : "Unpinned (still cached in SQLite until storage cleanup)."
                                );
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                offlineStatus === "pinned"
                                    ? "bg-indigo-600 text-white"
                                    : "bg-slate-800 hover:bg-slate-700 text-slate-200"
                            }`}
                            title={offlineStatus === "pinned" ? "Saved permanently offline" : "Pin so offline copy won't auto-expire"}
                        >
                            <Pin className="w-3.5 h-3.5" />
                            {offlineStatus === "pinned" ? "Offline Pinned" : "Pin Offline"}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving || loading}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white transition"
                    >
                        {saving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                            <Download className="w-3.5 h-3.5" />
                        )}
                        Save PDF / File
                    </button>

                    {objectUrl && (
                        <a
                            href={objectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition"
                        >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Open
                        </a>
                    )}

                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title="Close preview"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </header>

            {savedMsg && (
                <div className="px-4 py-2 bg-emerald-950/90 border-b border-emerald-800 text-emerald-300 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{savedMsg}</span>
                </div>
            )}

            {error && (
                <div className="px-4 py-2 bg-rose-950/90 border-b border-rose-800 text-rose-300 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <div className="flex-1 overflow-auto bg-slate-950 flex items-center justify-center p-2 sm:p-4">
                {loading ? (
                    <div className="flex flex-col items-center gap-3 text-slate-300">
                        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
                        <p className="text-sm">Preparing document viewer...</p>
                    </div>
                ) : objectUrl ? (
                    <RichFilePreviewCanvas
                        objectUrl={objectUrl}
                        filename={doc.filename}
                        mimeType={doc.mimeType}
                        title={doc.title}
                        onTriggerSave={handleSave}
                        saving={saving}
                    />
                ) : (
                    <p className="text-sm text-slate-400">No preview available.</p>
                )}
            </div>
        </div>
    );
}

