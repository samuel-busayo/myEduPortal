import React from "react";
import { Wifi, WifiOff } from "lucide-react";
import { useNetwork } from "../hooks/useNetwork";

export function ConnectivityStatus() {
  const isOnline = useNetwork();

  if (isOnline) {
    return (
      <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full border border-emerald-100">
        <Wifi className="h-3 w-3" />
        <span className="text-[10px] font-black uppercase tracking-widest">Cloud Connected</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-600 rounded-full border border-amber-100 animate-pulse">
      <WifiOff className="h-3 w-3" />
      <span className="text-[10px] font-black uppercase tracking-widest">Offline Mode Active</span>
    </div>
  );
}
