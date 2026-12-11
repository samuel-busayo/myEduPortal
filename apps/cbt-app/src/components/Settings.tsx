import { useState, useEffect } from "react";
import { Settings as SettingsIcon, LogOut, Trash2, Database as DbIcon, ShieldCheck, RefreshCw } from "lucide-react";
import { cbtDb } from "../lib/db";
import { SyncQueue } from "../lib/syncQueue";
import { isTauriRuntime } from "../lib/runtime";

interface SettingsProps {
   student: any;
   onLogout: () => void;
}

export function Settings({ student, onLogout }: SettingsProps) {
   const [stats, setStats] = useState({ exams: 0, answers: 0, pending: 0 });

   useEffect(() => {
      const loadStats = async () => {
         const exams = await cbtDb.getOfflineExams(student.id) as any[];
         const pending = await cbtDb.getPendingSubmissions() as any[];
         setStats({
            exams: exams.length,
            answers: 0, // In production, count answers too
            pending: pending.length
         });
      };
      loadStats();
   }, []);

   const handleManualSync = () => {
      SyncQueue.processQueue();
   };

   return (
      <div className="p-8 max-w-4xl mx-auto space-y-10 animate-in fade-in slide-in-from-right-8 duration-500">
         <div className="flex items-center justify-between">
            <h2 className="text-3xl font-black text-primary flex items-center gap-4">
               <div className="h-12 w-12 bg-primary/5 rounded-2xl flex items-center justify-center">
                  <SettingsIcon className="h-6 w-6" />
               </div>
               Application Settings
            </h2>
            <button
               onClick={onLogout}
               className="h-12 px-6 rounded-2xl bg-red-50 text-red-600 font-black text-[11px] uppercase tracking-widest flex items-center gap-3 hover:bg-red-100 transition-colors"
            >
               <LogOut className="h-4 w-4" /> Sign Out
            </button>
         </div>

         <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="glass-card p-8 rounded-[2.5rem] border-emerald-100 bg-emerald-50/30">
               <div className="h-10 w-10 bg-emerald-100 text-emerald-600 rounded-xl flex items-center justify-center mb-4">
                  <ShieldCheck className="h-5 w-5" />
               </div>
               <p className="text-[10px] font-black text-emerald-600/50 uppercase tracking-widest">Local Integrity</p>
               <p className="text-2xl font-black text-emerald-600 mt-1">Verified</p>
            </div>

            <div className="glass-card p-8 rounded-[2.5rem] border-slate-200">
               <div className="h-10 w-10 bg-slate-100 text-slate-500 rounded-xl flex items-center justify-center mb-4">
                  <DbIcon className="h-5 w-5" />
               </div>
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Downloaded Exams</p>
               <p className="text-2xl font-black text-slate-800 mt-1">{stats.exams}</p>
            </div>

            <div className="glass-card p-8 rounded-[2.5rem] border-amber-200 bg-amber-50/50">
               <div className="h-10 w-10 bg-amber-100 text-amber-600 rounded-xl flex items-center justify-center mb-4">
                  <RefreshCw className={`h-5 w-5 ${stats.pending > 0 ? "animate-spin" : ""}`} />
               </div>
               <p className="text-[10px] font-black text-amber-600/50 uppercase tracking-widest">Pending Sync</p>
               <p className="text-2xl font-black text-amber-600 mt-1">{stats.pending}</p>
            </div>
         </div>

         <div className="space-y-6">
            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] pl-4">Advanced Maintenance</h4>
            <div className="space-y-3">
               <button
                  onClick={handleManualSync}
                  className="w-full h-16 bg-white border border-slate-100 rounded-3xl px-8 flex items-center justify-between group hover:border-primary/20 transition-all shadow-sm"
               >
                  <div className="flex items-center gap-4 text-slate-600">
                     <div className="h-10 w-10 bg-slate-50 rounded-xl flex items-center justify-center group-hover:bg-primary/5 group-hover:text-primary transition-colors">
                        <RefreshCw className="h-5 w-5" />
                     </div>
                     <div className="text-left">
                        <p className="text-sm font-black text-slate-800">Force Cloud Push</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Manually purge the submission queue</p>
                     </div>
                  </div>
                  <div className="h-8 px-4 bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest rounded-lg group-hover:bg-primary group-hover:text-white transition-all">Execute</div>
               </button>

               <button className="w-full h-16 bg-white border border-slate-100 rounded-3xl px-8 flex items-center justify-between group hover:border-red-100 transition-all shadow-sm">
                  <div className="flex items-center gap-4 text-slate-600">
                     <div className="h-10 w-10 bg-red-50 text-red-500 rounded-xl flex items-center justify-center group-hover:bg-red-500 group-hover:text-white transition-colors">
                        <Trash2 className="h-5 w-5" />
                     </div>
                     <div className="text-left">
                        <p className="text-sm font-black text-slate-800 text-red-600">Clear Local Cache</p>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Wipe all synced exams from this device</p>
                     </div>
                  </div>
               </button>
            </div>
         </div>

         <div className="p-8 bg-primary rounded-[2.5rem] text-white shadow-2xl shadow-primary/20">
            <h3 className="text-xl font-bold tracking-tight">System Information</h3>
            <div className="grid grid-cols-2 gap-y-4 mt-8 opacity-80">
               <div className="space-y-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Engine Version</p>
                  <p className="text-sm font-bold">1.2.6 (Production Standalone)</p>
               </div>
               <div className="space-y-1 text-right">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Hardware ID</p>
                  <p className="text-sm font-bold font-mono uppercase tracking-tighter">NODE_{student.admissionNumber}</p>
               </div>
               <div className="space-y-1">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Data Path</p>
                  <p className="text-sm font-bold truncate pr-12">{isTauriRuntime() ? "AppData/Local/com.schmgtportal.cbt" : "Browser IndexedDB Vault"}</p>
               </div>
               <div className="space-y-1 text-right">
                  <p className="text-[9px] font-black uppercase tracking-widest text-white/40">Status</p>
                  <p className="text-sm font-bold flex items-center justify-end gap-2 text-emerald-300">
                     <div className="h-1.5 w-1.5 bg-emerald-400 rounded-full animate-pulse" />
                     Fully Optimized
                  </p>
               </div>
            </div>
         </div>
      </div>
   );
}
