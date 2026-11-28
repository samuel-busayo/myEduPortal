import React, { useState, useEffect } from "react";
import { Lock, User, Globe, Loader2, ArrowRight, Building2, RefreshCw, Eye, EyeOff } from "lucide-react";
import { loginStudent, Student, SchoolConfig, getSchoolConfig, saveSchoolConfig, fetchSchoolMetadata, mergeSchoolConfig } from "../lib/auth";
import { triggerAppUpdateCheck } from "./UpdateChecker";
import { resolvePortalAssetUrl } from "../lib/config";

interface LoginProps {
  onLoginSuccess: (student: Student) => void;
}

export function Login({ onLoginSuccess }: LoginProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // App State: Provisioning vs Login
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [subdomainInput, setSubdomainInput] = useState("");
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [campusId, setCampusId] = useState("");

  useEffect(() => {
    // Check if app is already bound to a school
    const checkConfig = async () => {
      const config = await getSchoolConfig();
      if (config) {
        setSchoolConfig(config);
        // Pre-select the campus last used on this device (multi-campus schools)
        if (config.isMultiCampus && config.campusId) setCampusId(config.campusId);
      }
    };
    checkConfig();
  }, []);

  useEffect(() => {
    console.log("Current School Config:", schoolConfig);
  }, [schoolConfig]);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSub = subdomainInput.trim().toLowerCase();
    if (!cleanSub) return;

    setIsLoading(true);
    setError(null);
    setStatusMessage("Connecting to school portal...");

    const result = await fetchSchoolMetadata(cleanSub, (msg) => setStatusMessage(msg));
    if (result.success && result.config) {
      const cfg = mergeSchoolConfig(null, result.config);
      await saveSchoolConfig(cfg);
      setSchoolConfig(cfg);
      setCampusId("");
      setStatusMessage(null);
    } else {
      setError(result.error || "Provisioning failed");
      setStatusMessage(null);
    }
    setIsLoading(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolConfig) return;

    if (schoolConfig.isMultiCampus && !campusId) {
      setError("Please select your campus.");
      return;
    }

    setIsLoading(true);
    setError(null);
    setStatusMessage("Verifying credentials...");

    const result = await loginStudent(
      schoolConfig.subdomain,
      admissionNumber,
      pin,
      (msg) => setStatusMessage(msg),
      schoolConfig.isMultiCampus ? campusId : undefined
    );

    if (result.success && result.student) {
      // Remember the campus on this device for the next sign-in
      if (schoolConfig.isMultiCampus && campusId) {
        const remembered = { ...schoolConfig, campusId };
        await saveSchoolConfig(remembered).catch(() => { });
        setSchoolConfig(remembered);
      }
      setStatusMessage(null);
      onLoginSuccess(result.student);
    } else {
      // The school may have been upgraded to multi-campus (or a campus removed)
      // since this device was set up: refresh the campus list and ask again.
      if (result.code === "CAMPUS_REQUIRED" || result.code === "CAMPUS_INVALID") {
        const fresh = await fetchSchoolMetadata(schoolConfig.subdomain);
        if (fresh.success && fresh.config) {
          const merged = mergeSchoolConfig(schoolConfig, fresh.config);
          await saveSchoolConfig(merged).catch(() => { });
          setSchoolConfig(merged);
          setCampusId(merged.campusId || "");
        }
      }
      setError(result.error || "Login failed");
      setStatusMessage(null);
      setIsLoading(false);
    }
  };

  const getFullLogoUrl = (url?: string) => resolvePortalAssetUrl(url);

  return (
    <div className="h-screen w-full bg-white overflow-hidden flex font-sans">
      {/* Left side: Form */}
      <div className="flex w-full flex-col justify-center px-4 sm:px-8 lg:flex-none lg:w-[450px] xl:w-[500px] lg:px-12 xl:px-20 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)] h-full overflow-y-auto safe-area-pl safe-area-pr safe-area-pt safe-area-pb">
        <div className="mx-auto w-full max-w-sm sm:max-w-md animate-in fade-in slide-in-from-left-8 duration-700 delay-150 fill-mode-both flex flex-col items-center text-center py-4 sm:py-6 lg:py-8 my-auto">

          {/* Logo Section */}
          <div className="flex flex-col items-center group transition-all duration-500 hover:scale-105 mb-2 sm:mb-4">
            {schoolConfig?.logoUrl ? (
              <img
                src={getFullLogoUrl(schoolConfig.logoUrl) || ""}
                alt="Logo"
                className="h-12 sm:h-16 lg:h-20 w-auto object-contain drop-shadow-sm transition-transform duration-300"
              />
            ) : (
              <div className="flex items-center gap-2">
                <img src="/schmgt_logo.png" alt="Portal Logo" className="h-8 sm:h-10 w-auto object-contain" />
                <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">SchMgtPortal</span>
              </div>
            )}
          </div>

          {/* Heading */}
          <div className="mt-1 mb-4 sm:mb-6">
            <h2 className="text-lg sm:text-xl lg:text-[22px] font-extrabold text-primary tracking-tight leading-tight capitalize">
              {schoolConfig ? `Login to ${schoolConfig.name}` : "Set Up Your School App"}
            </h2>
            <p className="mt-1 text-[11px] sm:text-[12px] font-medium text-slate-500 leading-relaxed">
              {schoolConfig
                ? "Enter your details to start your exam."
                : "Enter your school name to start."}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="w-full p-3 bg-red-50 border border-red-100 text-red-600 text-[11px] font-bold rounded-xl animate-shake mb-4">
              {error}
            </div>
          )}

          {/* Connection / Progress Status */}
          {isLoading && statusMessage && (
            <div className="w-full p-2.5 sm:p-3 bg-blue-50/90 border border-blue-200 text-blue-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 mb-4 animate-pulse">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Form */}
          <div className="w-full text-left">
            {!schoolConfig ? (
              <form onSubmit={handleProvision} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">School Name / ID</label>
                  <div className="relative group">
                    <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors" />
                    <input
                      type="text"
                      value={subdomainInput}
                      onChange={(e) => setSubdomainInput(e.target.value.toLowerCase())}
                      placeholder="e.g. myschool"
                      className="input-field w-full pl-11 h-10 sm:h-11"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full flex items-center justify-center gap-2 sm:gap-3 mt-3 sm:mt-4 h-10 sm:h-11"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <>Continue <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} className="space-y-2.5 sm:space-y-3">
                {schoolConfig.isMultiCampus && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Campus</label>
                    <div className="relative group">
                      <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
                      <select
                        value={campusId}
                        onChange={(e) => { setCampusId(e.target.value); setError(null); }}
                        className="input-field w-full pl-11 h-10 sm:h-11 text-xs sm:text-sm appearance-none cursor-pointer"
                        required
                        disabled={isLoading}
                      >
                        <option value="" disabled>Select your campus</option>
                        {(schoolConfig.campuses || []).map((c) => (
                          <option key={c.id} value={c.id}>{c.campusName?.trim() || c.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Admission Number</label>
                  <div className="relative group">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors" />
                    <input
                      type="text"
                      value={admissionNumber}
                      onChange={(e) => setAdmissionNumber(e.target.value)}
                      placeholder="ID Number"
                      className="input-field w-full pl-11 h-10 sm:h-11 text-xs sm:text-sm"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Exam PIN / Password</label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
                    <input
                      type={showPin ? "text" : "password"}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="••••••"
                      className="input-field w-full pl-11 pr-11 h-10 sm:h-11 text-xs sm:text-sm"
                      required
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => setShowPin((prev) => !prev)}
                      disabled={isLoading}
                      aria-label={showPin ? "Hide exam PIN or password" : "Reveal exam PIN or password"}
                      title={showPin ? "Hide password" : "Reveal password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-primary hover:bg-slate-200/60 focus:outline-none transition-colors disabled:opacity-40"
                    >
                      {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full flex items-center justify-center gap-2 sm:gap-3 mt-3 h-10 sm:h-11"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <>Sign In <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Footer */}
          <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-slate-100 w-full flex flex-col items-center gap-2 sm:gap-3">
            <p className="text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
              <span className="h-px w-6 sm:w-8 bg-slate-200" />
              SchMgtPortal Engine v2.0.5
            </p>

            <div className="flex items-center justify-center gap-4 flex-wrap">
              <button
                type="button"
                onClick={triggerAppUpdateCheck}
                className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 px-2.5 py-1 rounded-lg transition-all uppercase tracking-widest flex items-center gap-1.5"
              >
                <RefreshCw className="w-3 h-3" />
                Check for Updates
              </button>

              <button
                type="button"
                onClick={async () => {
                  const { exit } = await import("@tauri-apps/plugin-process");
                  await exit(0);
                }}
                className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition-colors uppercase tracking-widest flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                Exit Application
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right side: Branding Banner */}
      <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
        <img
          className="absolute inset-0 h-full w-full object-cover"
          src="/portalLogin_image.png"
          alt="Exam Environment"
        />
        <div className="absolute inset-0 bg-primary/70 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/90 via-slate-900/40 to-transparent" />

        <div className="absolute bottom-16 left-16 right-16 text-white z-10 space-y-4">
          <h2 className="text-5xl font-extrabold leading-tight">Secure. Reliable. <br />Easy to Use.</h2>
          <p className="text-xl text-slate-200 max-w-lg leading-relaxed">
            This app is made for exams. We keep your work safe and help you focus on your questions.
          </p>
        </div>
      </div>
    </div>
  );
}
