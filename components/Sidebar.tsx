"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Globe2,
  Activity,
  BarChart3,
  BrainCircuit,
  ThermometerSun,
  Map,
  AlertTriangle,
  Clock,
  Bot,
  Settings,
  Menu,
  ChevronLeft,
  X,
  Building2,
  CloudRain,
  RadioTower,
  Sun
} from "lucide-react";
import clsx from "clsx";

const navItems = [
  { id: "dashboard", name: "Dashboard", icon: Globe2 },
  { id: "weather", name: "Live Weather", icon: CloudRain },
  { id: "earthquakes", name: "Earthquake Radar", icon: RadioTower },
  { id: "spaceweather", name: "Space Weather", icon: Sun },
  { id: "prediction", name: "Prediction Engine", icon: Activity },
  { id: "analysis", name: "Climate Analysis", icon: BarChart3 },
  { id: "insights", name: "AI Insights", icon: BrainCircuit },
  { id: "simulator", name: "Heatwave Simulator", icon: ThermometerSun },
  { id: "vizlab", name: "Visualization Lab", icon: Map },
  { id: "risk", name: "Environmental Risk", icon: AlertTriangle },
  { id: "timeline", name: "Future Timeline", icon: Clock },
  { id: "futurecity", name: "Future City", icon: Building2 },
  { id: "assistant", name: "AI Assistant", icon: Bot },
];

export default function Sidebar({ activeView, setActiveView }: { activeView: string, setActiveView: (view: string) => void }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={isMobileOpen}
        onClick={() => setIsMobileOpen(true)}
        className={clsx(
          "fixed left-4 top-4 z-[70] rounded-xl border border-white/10 bg-[#151517]/90 p-3 text-gray-200 shadow-lg backdrop-blur-xl transition-all lg:hidden",
          isMobileOpen && "pointer-events-none opacity-0"
        )}
      >
        <Menu className="h-5 w-5" />
      </button>

      {isMobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      <motion.aside
        initial={false}
        className={clsx(
          "fixed inset-y-0 left-0 z-[60] flex h-[100dvh] w-72 shrink-0 flex-col justify-between overflow-hidden border-r border-white/10 bg-[#080809]/95 py-6 shadow-2xl backdrop-blur-2xl transition-transform duration-300 lg:relative lg:inset-auto lg:z-50 lg:h-full lg:translate-x-0 lg:shadow-none lg:transition-[width]",
          isMobileOpen ? "translate-x-0" : "-translate-x-full",
          isCollapsed ? "lg:w-20" : "lg:w-72"
        )}
      >
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setIsMobileOpen(false)}
          className="absolute right-4 top-6 z-20 rounded-full p-2 text-gray-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>

        <button 
          type="button"
          aria-label={isCollapsed ? "Expand navigation" : "Collapse navigation"}
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="absolute right-4 top-6 z-20 hidden rounded-full p-2 text-gray-500 transition-colors hover:bg-white/10 hover:text-white lg:block"
        >
          {isCollapsed ? <Menu className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
        </button>

        <div className="px-4">
        {/* Brand */}
        <div className="flex h-10 cursor-default items-center gap-4 mb-8 px-2">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-gradient-to-b from-gray-700 to-black">
            <Globe2 className="text-white w-5 h-5" />
          </div>
          {!isCollapsed && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}>
              <h1 className="text-sm font-semibold text-white tracking-wide whitespace-nowrap">
                Sentinel OS
              </h1>
            </motion.div>
          )}
        </div>

        {/* Nav Links */}
        <nav className="space-y-2 overflow-y-auto max-h-[calc(100vh-250px)] custom-scrollbar pr-2">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveView(item.id);
                  setIsMobileOpen(false);
                }}
                aria-current={isActive ? "page" : undefined}
                title={isCollapsed ? item.name : undefined}
                className={clsx(
                  "w-full flex items-center gap-4 py-3 rounded-2xl text-sm font-medium transition-all duration-200 relative group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70",
                  isCollapsed ? "justify-center px-0" : "px-4",
                  isActive
                    ? "text-white bg-[#1c1c1e]"
                    : "text-gray-400 hover:text-white hover:bg-[#1c1c1e]/50"
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 bg-[#1c1c1e] rounded-2xl border border-white/10"
                    initial={false}
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <div className="relative z-10 flex items-center justify-center">
                  <item.icon
                    className={clsx(
                      "w-5 h-5 transition-colors",
                      isActive ? "text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]" : "text-gray-500 group-hover:text-white group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]"
                    )}
                  />
                </div>
                {!isCollapsed && (
                  <span className="relative z-10 whitespace-nowrap">{item.name}</span>
                )}
              </button>
            );
          })}
        </nav>
        </div>

        {/* Settings / Bottom area */}
        <div className="mt-4 border-t border-white/5 px-4 pt-4">
          <button
            type="button"
            className={clsx(
              "group flex w-full items-center gap-4 rounded-2xl py-3 text-left text-sm font-medium text-gray-400 transition-colors hover:bg-[#1c1c1e]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70",
              isCollapsed ? "justify-center px-0" : "px-4"
            )}
          >
            <Settings className="w-5 h-5 text-gray-500 transition-colors group-hover:text-white" />
            {!isCollapsed && <span className="whitespace-nowrap">Settings</span>}
          </button>
        </div>
      </motion.aside>
    </>
  );
}
