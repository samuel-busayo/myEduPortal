import React, { useState, useEffect, useCallback, useRef } from "react";
import { Lock, User, Globe, Loader2, ArrowRight, Building2, RefreshCw, Eye, EyeOff, Download, CheckCircle2, X } from "lucide-react";
import {
  clearRememberedCredentials,
  fetchSchoolMetadata,
  getRememberedCredentials,
  getSchoolConfig,
  loginStudent,
  mergeSchoolConfig,
  saveRememberedCredentials,
  saveSchoolConfig,
  SchoolConfig,
  Student,
  cacheLogoDataUrl,
} from "../lib/auth";
import { triggerAppUpdateCheck } from "../lib/updateEvents";
import { resolvePortalAssetUrl } from "../lib/config";
import { exitApplicationOrReturn, isTauriRuntime } from "../lib/runtime";
import {
  getPwaInstallSnapshot,
  subscribePwaInstallState,
  triggerPwaInstall,
  type PwaInstallSnapshot,
} from "../lib/pwa";

interface LoginProps {
  onLoginSuccess: (student: Student) => void;
  initialSchoolConfig?: SchoolConfig | null;
}

export function Login({ onLoginSuccess, initialSchoolConfig }: LoginProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // App State: Provisioning vs Login
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(
    initialSchoolConfig ?? null
  );
  const [subdomainInput, setSubdomainInput] = useState("");
  const [admissionNumber, setAdmissionNumber] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);
  const [campusId, setCampusId] = useState("");
  const [failedLogoSrc, setFailedLogoSrc] = useState<string | null>(null);
  const [bannerLoaded, setBannerLoaded] = useState(false);
  const [pwaState, setPwaState] = useState<PwaInstallSnapshot>(() => getPwaInstallSnapshot());
  const [showPwaGuide, setShowPwaGuide] = useState(false);
  const hydratedSubdomainRef = useRef<string | null>(null);

  useEffect(() => {
    if (isTauriRuntime()) return;
    return subscribePwaInstallState(setPwaState);
  }, []);

  const handleInstallPwaClick = async () => {
    if (pwaState.canPrompt) {
      const outcome = await triggerPwaInstall();
      if (outcome === "unavailable") {
        setShowPwaGuide(true);
      }
      return;
    }
    setShowPwaGuide((prev) => !prev);
  };

  const hydrateSchoolAndRememberedCredentials = useCallback(async (config: SchoolConfig) => {
    setSchoolConfig(config);
    setFailedLogoSrc(null);
    const normalizedSub = config.subdomain.trim().toLowerCase();
    const alreadyHydrated = hydratedSubdomainRef.current === normalizedSub;
    hydratedSubdomainRef.current = normalizedSub;

    const saved = await getRememberedCredentials(config.subdomain);

    if (alreadyHydrated) {
      if (config.isMultiCampus && config.campuses?.length) {
        const preferred = saved?.campusId || config.campusId || "";
        if (preferred && config.campuses.some((c) => c.id === preferred)) {
          setCampusId((prev) =>
            prev && config.campuses?.some((c) => c.id === prev) ? prev : preferred
          );
        }
      }
      return;
    }

    // Pre-select the campus last used on this device (multi-campus schools)
    const fallbackCampus =
      config.isMultiCampus && config.campusId && config.campuses?.some((c) => c.id === config.campusId)
        ? config.campusId
        : "";
    setCampusId(fallbackCampus);

    if (saved) {
      setAdmissionNumber(saved.admissionNumber);
      setPin(saved.pin || "");
      setRememberMe(true);
      setHasSavedCredentials(true);
      if (config.isMultiCampus && saved.campusId && config.campuses?.some((c) => c.id === saved.campusId)) {
        setCampusId(saved.campusId);
      }
    } else {
      setRememberMe(false);
      setHasSavedCredentials(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const checkConfig = async () => {
      const config = initialSchoolConfig ?? (await getSchoolConfig());
      if (config && active) {
        await hydrateSchoolAndRememberedCredentials(config);
      }
    };
    void checkConfig();
    return () => {
      active = false;
    };
  }, [initialSchoolConfig, hydrateSchoolAndRememberedCredentials]);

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
      const resolvedUrl = resolvePortalAssetUrl(cfg.logoUrl);
      if (resolvedUrl) {
        const dataUrl = await cacheLogoDataUrl(resolvedUrl);
        if (dataUrl) cfg.logoDataUrl = dataUrl;
      }
      await saveSchoolConfig(cfg);
      hydratedSubdomainRef.current = null;
      await hydrateSchoolAndRememberedCredentials(cfg);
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

      if (rememberMe) {
        await saveRememberedCredentials(schoolConfig.subdomain, {
          admissionNumber: admissionNumber.trim(),
          pin,
          campusId: schoolConfig.isMultiCampus ? campusId : undefined,
          rememberMe: true,
        }).catch(() => { });
      } else {
        await clearRememberedCredentials(schoolConfig.subdomain).catch(() => { });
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

  const handleClearSavedCredentials = async () => {
    if (schoolConfig) {
      await clearRememberedCredentials(schoolConfig.subdomain);
    }
    setAdmissionNumber("");
    setPin("");
    setRememberMe(false);
    setHasSavedCredentials(false);
    setShowPin(false);
    setError(null);
  };

  const getFullLogoUrl = (url?: string) => resolvePortalAssetUrl(url);
  const resolvedLogoSrc = schoolConfig?.logoDataUrl || getFullLogoUrl(schoolConfig?.logoUrl);
  const showSchoolLogo = Boolean(resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc);

  return (
    <div className="h-[100dvh] w-full bg-white overflow-hidden flex font-sans">
      {/* Left side: Form */}
      <div className="flex w-full h-full items-center justify-center px-4 sm:px-8 lg:flex-none lg:w-[450px] xl:w-[500px] lg:px-12 xl:px-16 bg-white z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.05)] overflow-hidden safe-area-pl safe-area-pr safe-area-pt safe-area-pb">
        <div className="mx-auto w-full max-w-sm sm:max-w-[380px] max-h-[85dvh] overflow-y-auto px-1 py-1.5 animate-in fade-in slide-in-from-left-8 duration-700 delay-150 fill-mode-both flex flex-col items-center text-center">

          {/* Logo Section */}
          <div className="flex flex-col items-center group transition-all duration-500 hover:scale-105 mb-1.5 shrink-0">
            {showSchoolLogo && resolvedLogoSrc ? (
              <img
                src={resolvedLogoSrc}
                alt={`${schoolConfig?.name || "School"} Logo`}
                onError={() => {
                  if (resolvedLogoSrc && failedLogoSrc !== resolvedLogoSrc) {
                    setFailedLogoSrc(resolvedLogoSrc);
                  }
                }}
                className="h-10 sm:h-11 lg:h-12 w-auto object-contain drop-shadow-sm transition-transform duration-300"
              />
            ) : schoolConfig ? (
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-primary text-white flex items-center justify-center font-black text-lg sm:text-xl shadow-md">
                {schoolConfig.name.trim().charAt(0).toUpperCase() || "S"}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <img src="./schmgt_logo.png" alt="Portal Logo" className="h-8 sm:h-9 w-auto object-contain" />
                <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">SchMgtPortal</span>
              </div>
            )}
          </div>

          {/* Heading */}
          <div className="mt-0.5 mb-2.5 shrink-0">
            <h2 className="text-base sm:text-lg font-extrabold text-primary tracking-tight leading-snug capitalize">
              {schoolConfig ? `Login to ${schoolConfig.name}` : "Set Up Your School App"}
            </h2>
            <p className="mt-0.5 text-[11px] sm:text-xs font-medium text-slate-500 leading-snug">
              {schoolConfig
                ? "Enter your details to start your exam."
                : "Enter your school name to start."}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="w-full p-2.5 bg-red-50 border border-red-100 text-red-600 text-[11px] font-bold rounded-xl animate-shake mb-2.5 shrink-0">
              {error}
            </div>
          )}

          {/* Connection / Progress Status */}
          {isLoading && statusMessage && (
            <div className="w-full p-2.5 bg-blue-50/90 border border-blue-200 text-blue-700 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 mb-2.5 animate-pulse shrink-0">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Form */}
          <div className="w-full text-left">
            {!schoolConfig ? (
              <form onSubmit={handleProvision} className="space-y-2.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">School Name / ID</label>
                  <div className="relative group">
                    <Globe className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors" />
                    <input
                      type="text"
                      value={subdomainInput}
                      onChange={(e) => setSubdomainInput(e.target.value.toLowerCase())}
                      placeholder="e.g. myschool"
                      className="input-field w-full pl-11 h-9 sm:h-10"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full flex items-center justify-center gap-2 sm:gap-3 mt-2 h-9 sm:h-10"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <>Continue <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleLogin} autoComplete="on" className="space-y-1.5">
                {schoolConfig.isMultiCampus && (
                  <div className="space-y-0.5">
                    <label htmlFor="cbt-campus" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Campus</label>
                    <div className="relative group">
                      <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
                      <select
                        id="cbt-campus"
                        name="campusId"
                        value={campusId}
                        onChange={(e) => { setCampusId(e.target.value); setError(null); }}
                        className="input-field w-full pl-11 h-9 text-xs sm:text-sm appearance-none cursor-pointer"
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
                <div className="space-y-0.5">
                  <label htmlFor="cbt-admission-number" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Admission Number</label>
                  <div className="relative group">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors" />
                    <input
                      id="cbt-admission-number"
                      name="username"
                      type="text"
                      autoComplete="username"
                      value={admissionNumber}
                      onChange={(e) => setAdmissionNumber(e.target.value)}
                      placeholder="ID Number"
                      className="input-field w-full pl-11 h-9 text-xs sm:text-sm"
                      required
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="space-y-0.5">
                  <label htmlFor="cbt-exam-pin" className="text-[10px] font-bold uppercase tracking-widest text-slate-400 pl-1">Exam PIN / Password</label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 group-focus-within:text-primary transition-colors pointer-events-none" />
                    <input
                      id="cbt-exam-pin"
                      name="password"
                      type={showPin ? "text" : "password"}
                      autoComplete="current-password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      placeholder="••••••"
                      className="input-field w-full pl-11 pr-11 h-9 text-xs sm:text-sm"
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

                <div className="flex items-center justify-between pt-0.5 px-0.5">
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setRememberMe(checked);
                        if (!checked && schoolConfig) {
                          void clearRememberedCredentials(schoolConfig.subdomain);
                          setHasSavedCredentials(false);
                        }
                      }}
                      disabled={isLoading}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                    />
                    <span>Remember login details</span>
                  </label>

                  {(hasSavedCredentials || (rememberMe && (admissionNumber || pin))) && (
                    <button
                      type="button"
                      onClick={handleClearSavedCredentials}
                      disabled={isLoading}
                      className="text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-red-500 transition-colors cursor-pointer"
                    >
                      Clear saved
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full flex items-center justify-center gap-2 sm:gap-3 mt-1.5 h-9"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                  ) : (
                    <>Sign In <ArrowRight className="h-4 w-4" /></>
                  )}
                </button>
              </form>
            )}

            {/* Web CBT PWA Download / Install Action */}
            {!isTauriRuntime() && (
              <div className="mt-2 w-full">
                {pwaState.isInstalled ? (
                  <div className="w-full px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold flex items-center justify-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Installed as Offline CBT App</span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => void handleInstallPwaClick()}
                      className="w-full h-9 rounded-xl border border-primary/25 bg-primary/5 hover:bg-primary/10 text-primary text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 shrink-0" />
                      <span>Download / Install CBT App (PWA)</span>
                    </button>

                    {showPwaGuide && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-left text-[11px] text-slate-600 space-y-1 relative">
                        <button
                          type="button"
                          onClick={() => setShowPwaGuide(false)}
                          aria-label="Close install guide"
                          className="absolute right-2 top-2 p-1 rounded text-slate-400 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <p className="font-black text-slate-800 pr-5">
                          Install SchMgtPortal CBT on this device
                        </p>
                        {pwaState.isIosSafari ? (
                          <p className="leading-relaxed">
                            Tap the <strong>Share</strong> icon in Safari, then select{" "}
                            <strong>Add to Home Screen</strong> to launch Exam Room in app mode.
                          </p>
                        ) : (
                          <p className="leading-relaxed">
                            Open your browser&apos;s address bar <strong>Install</strong> icon or browser menu (⋮) and choose{" "}
                            <strong>Install SchMgtPortal CBT</strong>.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="mt-2.5 pt-2 border-t border-slate-100 w-full flex flex-col items-center gap-1 shrink-0">
            <p className="text-[10px] font-bold text-slate-400 capitalize tracking-[0.2em] flex items-center justify-center gap-2">
              <span className="h-px w-6 sm:w-8 bg-slate-200" />
              SchMgtPortal Engine v2.0.6
            </p>

            <div className="flex items-center justify-center gap-4 flex-wrap">
              {isTauriRuntime() && (
                <button
                  type="button"
                  onClick={triggerAppUpdateCheck}
                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 px-2.5 py-1 rounded-lg transition-all uppercase tracking-widest flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3 h-3" />
                  Check for Updates
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await exitApplicationOrReturn("/student/cbt");
                }}
                className="text-[10px] font-bold text-slate-400 hover:text-red-500 transition-colors uppercase tracking-widest flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                {isTauriRuntime() ? "Exit Application" : "Back to Web Portal"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right side: Branding Banner */}
      <div className="relative hidden w-0 flex-1 lg:block bg-slate-900">
        <img
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${bannerLoaded ? "opacity-100" : "opacity-0"}`}
          src="./portalLogin_image.webp"
          alt="Exam Environment"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          onLoad={() => setBannerLoaded(true)}
          onError={() => setBannerLoaded(true)}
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
