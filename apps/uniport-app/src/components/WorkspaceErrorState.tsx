interface WorkspaceErrorStateProps {
    message: string;
    onRetry: () => void;
    onSwitchAccount?: () => void;
}

export function WorkspaceErrorState({
    message,
    onRetry,
    onSwitchAccount,
}: WorkspaceErrorStateProps) {
    return (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-6 text-sm text-rose-700 dark:text-rose-200 space-y-3">
            <p className="font-medium">{message}</p>
            <div className="flex flex-wrap items-center gap-2">
                <button
                    type="button"
                    onClick={onRetry}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition"
                >
                    Retry
                </button>
                {onSwitchAccount && (
                    <button
                        type="button"
                        onClick={onSwitchAccount}
                        className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/40 transition"
                    >
                        Switch Account
                    </button>
                )}
            </div>
        </div>
    );
}

