export const CBT_CHECK_UPDATES_EVENT = "cbt:check-for-updates";

export function triggerAppUpdateCheck() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CBT_CHECK_UPDATES_EVENT));
  }
}

