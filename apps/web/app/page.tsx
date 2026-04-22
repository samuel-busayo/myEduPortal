"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ShieldCheck, Zap, ArrowRight, UserPlus, FileText, Menu, UploadCloud, Download, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export default function MarketingPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="px-6 lg:px-12 h-16 flex items-center border-b bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary">
          <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={40} height={40} className="object-contain" style={{ height: '40px', width: 'auto' }} />
          <span>myEduportal</span>
        </div>
        <nav className="ml-auto hidden md:flex gap-6 items-center">
          <Link href="#features" className="text-sm font-medium hover:text-primary transition-colors">Features</Link>
          <Link href="#how-it-works" className="text-sm font-medium hover:text-primary transition-colors">How it works</Link>

          <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 shadow rounded-md px-4" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
        </nav>
        <div className="ml-auto md:hidden">
          {mounted && (
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon">
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Toggle navigation menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="flex flex-col gap-4">
                <Link href="#features" className="text-lg font-medium hover:text-primary">Features</Link>
                <Link href="#how-it-works" className="text-lg font-medium hover:text-primary">How it works</Link>
                <div className="border-t my-4"></div>

                <Button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 shadow rounded-md" asChild>
                  <Link href="/register">Get Started</Link>
                </Button>
              </SheetContent>
            </Sheet>
          )}
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="w-full pt-10 pb-20 lg:pt-16 lg:pb-32 bg-primary relative overflow-hidden text-white">
          <div className="absolute top-0 inset-x-0 h-px bg-white/10"></div>
          
          <div className="container px-4 md:px-6 mx-auto grid lg:grid-cols-2 gap-12 lg:gap-8 items-center relative z-10 w-full max-w-6xl">
            <div className="space-y-6 text-center lg:text-left pt-6 lg:pt-0 lg:-mt-8">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl leading-tight">
                Create Your School Portal in Minutes <br className="hidden sm:block" />
                <span className="text-secondary">No Setup Needed</span>
              </h1>
              <p className="max-w-[600px] text-slate-300 md:text-xl leading-relaxed mx-auto lg:mx-0">
                Manage students, teachers, and report sheets from your own dedicated school portal.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-4">
                <Button size="lg" className="h-12 px-6 py-3 rounded-lg text-base shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all bg-secondary text-secondary-foreground hover:bg-secondary/90 border border-secondary" asChild>
                  <Link href="/register">Create Your Free School Portal <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
                <Button variant="outline" size="lg" className="h-12 px-6 py-3 rounded-lg text-base bg-white/5 border-white/20 text-white hover:bg-white/10 hover:text-white backdrop-blur-sm transition-all hover:-translate-y-0.5" asChild>
                  <Link href="/demo">View Demo</Link>
                </Button>
              </div>
            </div>

            {/* Dashboard UI Preview Mockup */}
            <div className="relative mx-auto w-full max-w-lg lg:max-w-none mt-8 lg:mt-0 xl:scale-105 lg:translate-x-4">
              <div className="group rounded-xl border border-white/10 bg-slate-900/80 backdrop-blur-md shadow-2xl overflow-hidden transform perspective-1000 rotate-y-[-5deg] rotate-x-[2deg] transition-all duration-700 ease-out hover:rotate-y-0 hover:rotate-x-0 hover:scale-[1.02]">
                {/* Mockup Header */}
                <div className="h-10 border-b border-white/10 flex items-center px-4 gap-2 bg-slate-800/50">
                  <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                  <div className="ml-4 h-4 w-32 bg-white/10 rounded"></div>
                </div>
                {/* Mockup Content */}
                <div className="p-4 grid gap-4 pointer-events-none">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-white/5 border border-white/5 space-y-2 relative overflow-hidden">
                       <div className="h-4 w-16 bg-blue-400/20 rounded"></div>
                       <div className="h-8 w-24 bg-white/90 rounded mt-2"></div>
                       <div className="absolute right-[-10px] bottom-[-10px] opacity-10"><Zap className="w-16 h-16 text-blue-400" /></div>
                    </div>
                    <div className="p-4 rounded-lg bg-white/5 border border-white/5 space-y-2 relative overflow-hidden">
                       <div className="h-4 w-20 bg-emerald-400/20 rounded"></div>
                       <div className="h-8 w-16 bg-white/90 rounded mt-2"></div>
                       <div className="absolute right-[-10px] bottom-[-10px] opacity-10"><UserPlus className="w-16 h-16 text-emerald-400" /></div>
                    </div>
                  </div>
                  <div className="h-40 rounded-lg bg-white/5 border border-white/5 p-4 flex flex-col justify-between">
                    <div className="flex justify-between items-center mb-4">
                       <div className="h-4 w-32 bg-white/20 rounded"></div>
                       <div className="h-6 w-16 bg-secondary/20 rounded-full"></div>
                    </div>
                    <div className="space-y-3">
                        <div className="h-8 w-full bg-slate-800 rounded flex items-center px-3"><div className="h-2 w-1/3 bg-white/20 rounded"></div></div>
                        <div className="h-8 w-full bg-slate-800 rounded flex items-center px-3"><div className="h-2 w-1/2 bg-white/20 rounded"></div></div>
                        <div className="h-8 w-full bg-slate-800 rounded flex items-center px-3"><div className="h-2 w-1/4 bg-white/20 rounded"></div></div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="absolute -inset-1.5 bg-gradient-to-tr from-secondary/30 to-transparent rounded-xl blur-lg -z-10 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
            </div>
          </div>
        </section>

        {/* Social Proof */}
        <section className="w-full py-12 bg-slate-50 border-b">
          <div className="container px-4 md:px-6 mx-auto text-center space-y-6">
            <h3 className="text-sm font-semibold tracking-wider text-slate-500 uppercase flex items-center justify-center gap-4">
               <span className="hidden sm:block w-12 h-px bg-slate-300"></span>
               Trusted by schools getting started with digital management
               <span className="hidden sm:block w-12 h-px bg-slate-300"></span>
            </h3>
            <div className="flex flex-wrap justify-center items-center gap-6 md:gap-12 text-slate-600 font-medium text-[13px] sm:text-sm">
               <span className="flex items-center gap-2">⚡ Portals created in seconds</span>
               <span className="flex items-center gap-2">⚡ Teachers uploading scores in minutes</span>
               <span className="flex items-center gap-2">⚡ Official reports generated instantly</span>
               <span className="flex items-center gap-2">⚡ Secure access for parents and students</span>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="w-full py-20 bg-white">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">Everything you need to run your school</h2>
              <p className="mt-4 text-lg text-slate-500">Simple, fast, and built for real school workflows.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <Zap className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Get Your School Portal Instantly</h3>
                <p className="text-slate-600 leading-relaxed text-left">Register your school and your portal is ready immediately; no technical setup required.</p>
              </div>
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <UserPlus className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Manage Students & Teachers Easily</h3>
                <p className="text-slate-600 leading-relaxed text-left">Add teachers, students, and classes in minutes from a simple admin dashboard.</p>
              </div>
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Upload Scores & Generate Reports</h3>
                <p className="text-slate-600 leading-relaxed text-left">Teachers upload CA and exam scores, and report sheets are generated instantly.</p>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="w-full py-20 bg-slate-50 border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto max-w-5xl">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">How It Works</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-12 md:gap-8 relative">
              <div className="hidden md:block absolute top-[24px] left-[15%] w-[70%] h-px bg-slate-300 z-0"></div>
              {[
                { step: "1", title: "Register Your School", desc: "Sign up and instantly get your personalized school portal." },
                { step: "2", title: "Add Teachers & Students", desc: "Set up your school structure in minutes." },
                { step: "3", title: "Upload Scores & Generate Reports", desc: "Teachers upload scores and report sheets are ready immediately." }
              ].map((item, i) => (
                <div key={i} className="flex flex-col items-center text-center space-y-4 relative z-10 w-full bg-slate-50 pt-2 lg:pt-0">
                  <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shadow-md ring-8 ring-slate-50">
                    {item.step}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-2">{item.title}</h3>
                  <p className="text-slate-600 leading-relaxed max-w-[280px]">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Product Previews Section */}
        <section className="w-full py-24 bg-white overflow-hidden border-t border-slate-100">
          <div className="container px-4 md:px-6 mx-auto">
             <div className="text-center mb-20">
               <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">See Your School Portal in Action</h2>
             </div>
             
             <div className="space-y-24 max-w-6xl mx-auto">
               {/* Preview 1: Admin */}
               <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                  <div className="order-2 lg:order-1 space-y-6">
                     <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-primary/5 text-primary border-primary/20">Admin View</div>
                     <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Unified Management Dashboard</h3>
                     <p className="text-slate-600 text-lg leading-relaxed">Oversee total students, teachers, and active classes at a glance. Add new staff securely without technical hurdles.</p>
                  </div>
                  <div className="order-1 lg:order-2">
                     <div className="rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden transform hover:-translate-y-1 transition-transform">
                        <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4"><div className="h-3 w-3 rounded-full bg-rose-400"></div><div className="ml-2 h-3 w-3 rounded-full bg-amber-400"></div><div className="ml-2 h-3 w-3 rounded-full bg-emerald-400"></div></div>
                        <div className="p-6 grid gap-4 bg-slate-50">
                           <div className="grid grid-cols-3 gap-4">
                              <div className="bg-white p-4 rounded-lg border shadow-sm"><div className="h-3 w-12 bg-slate-200 rounded mb-3"></div><div className="h-8 w-12 bg-slate-800 rounded"></div></div>
                              <div className="bg-white p-4 rounded-lg border shadow-sm"><div className="h-3 w-16 bg-slate-200 rounded mb-3"></div><div className="h-8 w-10 bg-slate-800 rounded"></div></div>
                              <div className="bg-white p-4 rounded-lg border shadow-sm"><div className="h-3 w-10 bg-slate-200 rounded mb-3"></div><div className="h-8 w-8 bg-slate-800 rounded"></div></div>
                           </div>
                           <div className="bg-white p-6 rounded-lg border shadow-sm h-40 flex flex-col justify-center gap-4">
                              <div className="flex items-center justify-between border-b pb-3"><div className="h-3 w-24 bg-slate-200 rounded"></div><div className="h-4 w-12 bg-primary/20 rounded"></div></div>
                              <div className="flex items-center justify-between border-b pb-3"><div className="h-3 w-32 bg-slate-200 rounded"></div><div className="h-4 w-16 bg-primary/20 rounded"></div></div>
                           </div>
                        </div>
                     </div>
                  </div>
               </div>

               {/* Preview 2: Teacher Upload */}
               <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                  <div className="order-1 lg:order-1 relative">
                     <div className="rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden transform translate-x-4 lg:translate-x-8 hover:-translate-y-1 transition-transform z-10 relative">
                        <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4"><div className="h-3 w-3 rounded-full bg-rose-400"></div><div className="ml-2 h-3 w-3 rounded-full bg-amber-400"></div><div className="ml-2 h-3 w-3 rounded-full bg-emerald-400"></div></div>
                        <div className="p-8 bg-slate-50">
                           <div className="bg-white p-8 rounded-lg border shadow-sm text-center border-dashed border-2 border-slate-300">
                              <div className="mx-auto w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mb-4"><UploadCloud className="h-7 w-7 text-primary" /></div>
                              <div className="h-5 w-40 bg-slate-800 rounded mx-auto mb-3"></div>
                              <div className="h-3 w-56 bg-slate-400 rounded mx-auto"></div>
                              <div className="mt-6 inline-block px-6 py-2.5 bg-primary text-white text-sm font-medium rounded-md shadow-sm">Browse Files</div>
                           </div>
                        </div>
                     </div>
                     <div className="absolute top-8 -left-4 lg:-left-8 w-full h-full border-2 border-dashed border-primary/20 rounded-xl -z-10"></div>
                  </div>
                  <div className="order-2 lg:order-2 space-y-6">
                     <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">Teacher View</div>
                     <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Frictionless Score Uploads</h3>
                     <p className="text-slate-600 text-lg leading-relaxed">Subject teachers can securely upload Continuous Assessment (CA) and Exam scores directly from spreadsheets in seconds.</p>
                  </div>
               </div>

               {/* Preview 3: Student Report */}
               <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                  <div className="order-2 lg:order-1 space-y-6">
                     <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-blue-50 text-blue-700 border-blue-200">Student & Parent View</div>
                     <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Instant Report Sheets</h3>
                     <p className="text-slate-600 text-lg leading-relaxed">As soon as scores are finalized, professional and branded report sheets are automatically generated for student download.</p>
                  </div>
                  <div className="order-1 lg:order-2 relative">
                     <div className="rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-w-sm mx-auto transform hover:-translate-y-1 transition-transform">
                        <div className="p-8 bg-slate-50 text-center border-b border-slate-200 relative overflow-hidden">
                           <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 rounded-full blur-xl transform translate-x-1/2 -translate-y-1/2"></div>
                           <div className="h-12 w-12 bg-primary/10 rounded-full mx-auto mb-4 border border-primary/20"></div>
                           <div className="h-5 w-32 bg-slate-800 rounded mx-auto mb-2"></div>
                           <div className="h-3 w-20 bg-slate-400 rounded mx-auto"></div>
                        </div>
                        <div className="p-6 space-y-4 bg-white">
                           <div className="flex justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-100 shadow-sm">
                              <div className="h-3 w-20 bg-slate-600 rounded"></div><div className="h-4 w-10 bg-emerald-500 rounded"></div>
                           </div>
                           <div className="flex justify-between items-center bg-slate-50 p-4 rounded-lg border border-slate-100 shadow-sm">
                              <div className="h-3 w-20 bg-slate-600 rounded"></div><div className="h-4 w-10 bg-primary/100 rounded"></div>
                           </div>
                           <div className="mt-6 w-full h-12 bg-secondary rounded flex items-center justify-center gap-2 hover:bg-secondary/90 cursor-pointer shadow-md transition-colors"><Download className="h-5 w-5 text-slate-900" /><span className="font-semibold text-slate-900 text-sm">Download PDF</span></div>
                        </div>
                     </div>
                  </div>
               </div>
             </div>
          </div>
        </section>

        {/* Coming Soon */}
        <section className="w-full py-24 bg-slate-50 border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto text-center max-w-3xl">
            <div className="inline-flex items-center rounded-full border border-slate-200 px-4 py-1 text-xs font-semibold bg-white text-slate-600 mb-8 shadow-sm">
               Coming Soon
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl text-slate-900">More Features Are On the Way</h2>
            <p className="mt-6 text-lg text-slate-600">
              CBT exams, parent access, and advanced analytics are currently in development.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="w-full py-24 bg-white relative overflow-hidden border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto text-center space-y-8 max-w-3xl relative z-10">
            <div className="space-y-6">
               <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl text-slate-900">Create Your School Portal Today. It's Free and Fast</h2>
               <p className="text-slate-600 text-lg sm:text-xl font-medium">Get started in minutes. No setup required.</p>
            </div>
            <div className="pt-4">
              <Button size="lg" className="h-14 px-10 text-lg shadow-xl hover:shadow-2xl transition-all bg-primary text-primary-foreground hover:bg-primary/90 hover:-translate-y-1 border border-primary" asChild>
                <Link href="/register">Create Your Free Portal <ArrowRight className="ml-2 h-5 w-5" /></Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full py-12 px-6 bg-primary text-[#D1D5DB]">
        <div className="container mx-auto max-w-6xl grid md:grid-cols-3 gap-8 md:gap-12">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 font-bold text-white text-xl">
              <Image src="/Myeduportal-logo.png" alt="MyEduPortal Logo" width={32} height={32} className="object-contain" style={{ height: '32px', width: 'auto' }} />
              <span>myEduPortal</span>
            </div>
            <p className="text-sm leading-relaxed max-w-xs">
              A simple and powerful school portal for managing students, teachers, and academic reports.
            </p>
            <div className="flex items-center gap-2 mt-4 text-xs font-medium text-emerald-300 bg-emerald-400/10 w-fit px-3 py-1.5 rounded-full border border-emerald-400/20">
              <Lock className="h-3 w-3" />
              Secure school data management
            </div>
          </div>

          {/* Navigation Column */}
          <div className="space-y-4 md:pl-12 lg:pl-20">
            <h4 className="text-white font-semibold">Product</h4>
            <ul className="space-y-3 text-sm">
              <li><Link href="#features" className="hover:text-white transition-colors">Features</Link></li>
              <li><Link href="#how-it-works" className="hover:text-white transition-colors">How it Works</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors text-secondary font-medium">Get Started</Link></li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="space-y-4">
            <h4 className="text-white font-semibold">Contact</h4>
            <ul className="space-y-3 text-sm">
              <li><a href="mailto:support@myeduportal.org" className="hover:text-white transition-colors">support@myeduportal.org</a></li>
              <li className="flex items-center gap-2">Lagos, Nigeria</li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="container mx-auto max-w-6xl mt-12 pt-8 border-t border-white/10 text-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <p>© {new Date().getFullYear()} myEduPortal. A product of <strong className="text-white">Coordi.Tech</strong>.</p>
          <div className="flex items-center gap-2 text-xs font-medium text-secondary bg-secondary/10 px-3 py-1.5 rounded-full">
              <Zap className="h-3 w-3" />
              Fast and reliable access
          </div>
        </div>
      </footer>
    </div>
  );
}
