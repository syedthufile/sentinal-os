"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Sidebar from "@/components/Sidebar";
import GlobeCanvas from "@/components/GlobeCanvas";
import { 
  Thermometer, 
  Droplets, 
  Activity, 
  AlertOctagon,
  Calendar,
  CloudLightning,
  Radar,
  Leaf,
  MessageSquare,
  Bot,
  ChevronRight,
  Download,
  Key,
  Satellite,
  Loader2,
  Building2,
  Clock,
  CloudRain,
  Wind,
  MapPin,
  RadioTower,
  AlertTriangle,
  Search,
  Sunrise,
  Sunset,
  BarChart2,
  Cpu,
  TrendingUp,
  ShieldAlert
} from "lucide-react";
import dynamic from 'next/dynamic';
import clsx from 'clsx';
import { IntelligenceEngine, AnomalyReport } from "@/lib/IntelligenceEngine";
import { GeminiClient } from "@/lib/GeminiClient";
import { TelemetryService, LiveTelemetry } from "@/lib/TelemetryService";

const Plot = dynamic(() => import('react-plotly.js'), { ssr: false });

export default function Home() {
  const [activeView, setActiveView] = useState("dashboard");
  const [metrics, setMetrics] = useState<any>(null);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [chartData, setChartData] = useState<any>(null);
  const [geoData, setGeoData] = useState<any>(null);
  const [nasaEvents, setNasaEvents] = useState<any[]>([]);
  
  // AI Chat State
  const [chatMessage, setChatMessage] = useState("");
  const [chatHistory, setChatHistory] = useState([{ role: "ai", text: "Hello! I am your Sentinel AI Assistant. How can I help you analyze the dataset today?" }]);
  const [apiKey, setApiKey] = useState("");
  const [isChatLoading, setIsChatLoading] = useState(false);

  // Advanced Live Prediction State
  const [livePredictCity, setLivePredictCity] = useState("");
  const [livePredictions, setLivePredictions] = useState<any[]>([]);
  const [isLivePredicting, setIsLivePredicting] = useState(false);
  const [predictionModelStatus, setPredictionModelStatus] = useState("");

  // Feature Importance & Heatwave Stats State
  const [featureImportance, setFeatureImportance] = useState<any>(null);
  const [heatwaveStats, setHeatwaveStats] = useState<any>(null);

  // Future City State
  const [simYear, setSimYear] = useState<number>(2024);

  // Live Telemetry State
  const [targetCity, setTargetCity] = useState("");
  const [isSearchingCity, setIsSearchingCity] = useState(false);
  const [liveTelemetry, setLiveTelemetry] = useState<LiveTelemetry | null>(null);

  // Export State
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [exportStep, setExportStep] = useState(0);

  // Time Machine State
  const [timeMachineYear, setTimeMachineYear] = useState<number>(2024);

  // Premium Module State
  const [isDatasetUploaded, setIsDatasetUploaded] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [localAnomalies, setLocalAnomalies] = useState<AnomalyReport[]>([]);

  // Weather State
  const [weatherCity, setWeatherCity] = useState("");
  const [isSearchingWeather, setIsSearchingWeather] = useState(false);
  const [weatherData, setWeatherData] = useState<any>(null);

  // Earthquake State
  const [earthquakes, setEarthquakes] = useState<any[]>([]);
  const [isEarthquakesLoading, setIsEarthquakesLoading] = useState(false);

  useEffect(() => {
    async function fetchData() {
      try {
        const [metricsRes, anomaliesRes, chartRes, geoRes, nasaRes, eqRes, fiRes, hwStatsRes] = await Promise.all([
          fetch("http://127.0.0.1:8000/metrics").catch(()=>null),
          fetch("http://127.0.0.1:8000/anomalies").catch(()=>null),
          fetch("http://127.0.0.1:8000/chart-data").catch(()=>null),
          fetch("http://127.0.0.1:8000/geo-data").catch(()=>null),
          fetch("http://127.0.0.1:8000/live-events").catch(()=>null),
          fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson").catch(()=>null),
          fetch("http://127.0.0.1:8000/feature-importance").catch(()=>null),
          fetch("http://127.0.0.1:8000/heatwave-stats").catch(()=>null),
        ]);
        
        if (metricsRes?.ok) setMetrics(await metricsRes.json());
        if (anomaliesRes?.ok) setAnomalies((await anomaliesRes.json()).anomalies || []);
        if (chartRes?.ok) setChartData(await chartRes.json());
        if (geoRes?.ok) setGeoData(await geoRes.json());
        if (nasaRes?.ok) setNasaEvents((await nasaRes.json()).events || []);
        if (eqRes?.ok) {
          const eqData = await eqRes.json();
          setEarthquakes(eqData.features || []);
        }
        if (fiRes?.ok) setFeatureImportance(await fiRes.json());
        if (hwStatsRes?.ok) setHeatwaveStats(await hwStatsRes.json());
      } catch (err) {
        console.error("Failed to connect to backend", err);
      }
    }
    fetchData();
  }, []);

  const handleLivePredict = async () => {
    if (!livePredictCity.trim()) return;
    setIsLivePredicting(true);
    setLivePredictions([]);
    setPredictionModelStatus("");
    try {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(livePredictCity)}&count=1`);
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        if (geoData.results && geoData.results.length > 0) {
          const { latitude, longitude, name } = geoData.results[0];
          
          // Fetch 7-day forecast with all needed fields
          const weatherRes = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
            `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_hours` +
            `&timezone=auto`
          );
          if (weatherRes.ok) {
            const wData = await weatherRes.json();
            const daily = wData.daily;

            // Build a 7-day rolling average for Tmax and Tmin
            const tmaxArr: number[] = daily.temperature_2m_max;
            const tminArr: number[] = daily.temperature_2m_min;

            const forecastList = daily.time.map((date: string, i: number) => {
              const tmax = tmaxArr[i] ?? 30;
              const tmin = tminArr[i] ?? 20;
              const rain = daily.precipitation_sum[i] ?? 0;
              const tavg = (tmax + tmin) / 2;
              const temp_range = tmax - tmin;
              const rain_indicator = rain > 0 ? 1 : 0;
              // 7-day rolling avg (use available window)
              const windowStart = Math.max(0, i - 6);
              const tmax_7day_avg = tmaxArr.slice(windowStart, i + 1).reduce((a: number, b: number) => a + b, 0) / (i - windowStart + 1);
              const tmin_7day_avg = tminArr.slice(windowStart, i + 1).reduce((a: number, b: number) => a + b, 0) / (i - windowStart + 1);
              const month = parseInt(date.split("-")[1], 10);
              return {
                date,
                tmax,
                tmin,
                rain,
                tavg: Math.round(tavg * 10) / 10,
                temp_range: Math.round(temp_range * 10) / 10,
                tmax_7day_avg: Math.round(tmax_7day_avg * 10) / 10,
                tmin_7day_avg: Math.round(tmin_7day_avg * 10) / 10,
                rain_indicator,
                month,
              };
            });
            
            const mlRes = await fetch("http://127.0.0.1:8000/predict-live-heatwave", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ city: name || livePredictCity, forecast: forecastList })
            });
            if (mlRes.ok) {
              const mlData = await mlRes.json();
              setLivePredictions(mlData.predictions);
              setPredictionModelStatus(mlData.status || "");
            }
          }
        }
      }
    } catch(e) {
      console.error(e);
    } finally {
      setIsLivePredicting(false);
    }
  };

  const handleSearchCity = async () => {
    if (!targetCity.trim()) return;
    setIsSearchingCity(true);
    const data = await TelemetryService.fetchLiveCityData(targetCity);
    if (data) {
      setLiveTelemetry(data);
      // Simulate dynamic chart response to real data
      setChartData({
        x: Array.from({length: 24}, (_, i) => `${i}:00`),
        y: Array.from({length: 24}, () => data.temperature + (Math.random() * 4 - 2))
      });
    }
    setIsSearchingCity(false);
  };

  const handleSearchWeather = async () => {
    if (!weatherCity.trim()) return;
    setIsSearchingWeather(true);
    try {
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(weatherCity)}&count=1`);
      if (geoRes.ok) {
        const geoData = await geoRes.json();
        if (geoData.results && geoData.results.length > 0) {
          const { latitude, longitude, name, country } = geoData.results[0];
          
          const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
          if (weatherRes.ok) {
            const wData = await weatherRes.json();
            setWeatherData({
              name,
              country,
              ...wData
            });
          }
        }
      }
    } catch(e) {
      console.error(e);
    } finally {
      setIsSearchingWeather(false);
    }
  };

  const handleExportPDF = () => {
    setIsExportingPDF(true);
    setExportStep(1);
    setTimeout(() => setExportStep(2), 1000);
    setTimeout(() => setExportStep(3), 2000);
    setTimeout(() => {
      setIsExportingPDF(false);
      window.print();
    }, 3000);
  };

  const handleUpload = () => {
    if (!selectedFile) return;
    setIsUploading(true);
    // Simulate parsing dataset
    setTimeout(() => {
      setIsUploading(false);
      setIsDatasetUploaded(true);
      setIsGenerating(true);
      
      // Run Local Intelligence Engine
      const dummyData = Array.from({length: 30}, () => 25 + (Math.random() * 5));
      dummyData[15] = 39.5; // Inject spike
      dummyData[16] = 38.2;
      const labels = Array.from({length: 30}, (_, i) => `May ${2026 + i}`);
      const detected = IntelligenceEngine.detectAnomalies(dummyData, labels);
      setLocalAnomalies(detected);
      
      // Simulate generating analytics
      setTimeout(() => {
        setIsGenerating(false);
      }, 2500);
    }, 1500);
  };

  const handleSendMessage = async () => {
    if (!chatMessage.trim()) return;
    const msg = chatMessage;
    setChatMessage("");
    setChatHistory(prev => [...prev, { role: "user", text: msg }]);
    setIsChatLoading(true);

    const contextStr = `The user is looking at the ${activeView} module. There are ${localAnomalies.length} critical anomalies detected in their uploaded dataset. Provide concise, expert insights.`;
    const aiResponse = await GeminiClient.query(msg, contextStr, apiKey);
    
    setChatHistory(prev => [...prev, { role: "ai", text: aiResponse }]);
    setIsChatLoading(false);
  };

  const getPlotConfig = () => {
    switch(activeView) {
      case 'insights':
        return {
          data: [
            { x: ['Urban', 'Rural', 'Coastal', 'Mountain', 'Desert'], y: [14, 3, 8, 1, 20], type: 'bar', marker: {color: ['#ef4444', '#10b981', '#3b82f6', '#8b5cf6', '#f59e0b']} }
          ],
          title: 'Regional Risk Distribution'
        };
      case 'simulator':
        return {
          data: [
            { z: [[1, 20, 30], [20, 1, 60], [30, 60, 1]], type: 'heatmap', colorscale: 'Hot' }
          ],
          title: 'Heatwave Stress Simulation'
        };
      case 'risk':
        return {
          data: [
            { x: [1, 2, 3, 4], y: [10, 11, 12, 13], mode: 'markers', marker: {size: [40, 60, 80, 100], color: ['#ef4444', '#f59e0b', '#3b82f6', '#10b981']}, text: ['A', 'B', 'C', 'D'] }
          ],
          title: 'Environmental Risk Clusters'
        };
      case 'timeline':
        return {
          data: [
            { x: ['2020', '2030', '2040', '2050'], y: [0, 2, 5, 10], fill: 'tozeroy', type: 'scatter', marker: {color: '#8b5cf6'} }
          ],
          title: 'Cumulative Impact Timeline'
        };
      default: // 'analysis'
        return {
          data: [
            { y: [1, 3, 2, 5, 4, 8, 7, 10, 9, 14], type: 'scatter', mode: 'lines+markers', marker: {color: '#10b981'}, line: {shape: 'spline', smoothing: 1.3}, name: 'Primary Vector' },
            { y: [0, 1, 1, 2, 2, 3, 4, 5, 4, 6], type: 'scatter', mode: 'lines', marker: {color: '#8b5cf6'}, line: {dash: 'dot', shape: 'spline', smoothing: 1.3}, name: 'Variance' }
          ],
          title: 'High-Fidelity AI Projection'
        };
    }
  };

  const currentPlot = getPlotConfig();

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden bg-[#000000] font-sans text-[#f5f5f7] selection:bg-gray-700">
      <Sidebar activeView={activeView} setActiveView={setActiveView} />
      <GlobeCanvas />
      <div className="absolute inset-0 z-0 bg-gradient-to-r from-black via-black/70 to-black/30 pointer-events-none" />

      <main className="relative z-10 flex h-full min-w-0 min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto scroll-smooth px-4 pb-6 pt-20 sm:px-6 sm:pt-6 lg:p-8">
        
        <div className="flex-1 min-h-0 relative">
          <AnimatePresence mode="wait">
            
            {activeView === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4, type: "spring" }}
                className="flex min-h-full flex-col gap-6 lg:h-full lg:gap-8"
              >
                <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Main Dashboard</h2>
                    <p className="text-gray-400 text-sm mt-1.5 flex items-center gap-2 font-medium">
                      <span className={clsx("w-2 h-2 rounded-full animate-pulse", liveTelemetry ? "bg-blue-500" : "bg-green-500")}></span>
                      {liveTelemetry ? `Live Telemetry Active: ${liveTelemetry.city}, ${liveTelemetry.country}` : "Dataset Telemetry Active"}
                    </p>
                  </div>
                  <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
                    <div className="relative">
                      <input 
                        type="text"
                        value={targetCity}
                        onChange={(e) => setTargetCity(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearchCity()}
                        placeholder="Search global city..."
                        className="w-full rounded-full border border-white/10 bg-[#1c1c1e] px-5 py-3 text-sm text-white outline-none transition-colors placeholder:text-gray-500 focus:border-blue-500/50 sm:w-64"
                      />
                      {isSearchingCity && <Loader2 className="w-4 h-4 text-blue-500 animate-spin absolute right-4 top-3" />}
                    </div>
                    <button 
                      onClick={handleExportPDF}
                      className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/10 bg-[#1c1c1e] px-4 py-2.5 text-sm font-medium transition-colors hover:bg-[#2c2c2e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70"
                    >
                      <Download className="w-4 h-4" /> Download PDF Report
                    </button>
                  </div>
                </header>

                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 sm:gap-4">
                  <MetricCard title={liveTelemetry ? "Temperature" : "Global Heat Index"} value={liveTelemetry ? `${liveTelemetry.temperature}°C` : metrics?.global_heat_index || "--"} trend={liveTelemetry ? liveTelemetry.status : "Critical"} status={liveTelemetry?.status === 'Nominal' ? 'success' : 'danger'} icon={Thermometer} />
                  <MetricCard title="Climate Risk Score" value={liveTelemetry ? liveTelemetry.risk_score : metrics?.climate_risk_score || "--"} trend="Elevated" status="warning" icon={AlertOctagon} />
                  <MetricCard title={liveTelemetry ? "Humidity" : "Heatwave Prob."} value={liveTelemetry ? `${liveTelemetry.humidity}%` : metrics?.heatwave_probability || "--"} trend="High" status="warning" icon={liveTelemetry ? Droplets : Thermometer} />
                  <MetricCard title={liveTelemetry ? "Wind Speed" : "Rainfall Stability"} value={liveTelemetry ? `${liveTelemetry.wind_speed} km/h` : metrics?.rainfall_stability || "--"} trend="Active" status="success" icon={liveTelemetry ? Activity : Droplets} />
                  <MetricCard title={liveTelemetry ? "Precipitation" : "Urban Heat Stress"} value={liveTelemetry ? `${liveTelemetry.precipitation} mm` : metrics?.urban_heat_stress || "--"} trend="Alert" status="danger" icon={liveTelemetry ? CloudLightning : Activity} />
                  <MetricCard title="Env. Health Index" value={metrics?.env_health_index || "72"} trend="Poor" status="warning" icon={Leaf} />
                </div>

                <div className="grid grid-cols-1 gap-4 lg:flex-1 lg:grid-cols-3 lg:min-h-0 lg:gap-6">
                  <div className="flex flex-col gap-4 lg:col-span-1 lg:gap-6">
                    <div className="glass-panel relative flex min-h-64 flex-col overflow-hidden rounded-3xl border border-white/5 bg-[#1c1c1e]/60 p-5 sm:p-6 lg:flex-1">
                      <div className="absolute -top-10 -right-10 opacity-10">
                        <Radar className="w-48 h-48 animate-spin" style={{ animationDuration: '4s' }} />
                      </div>
                      <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2 uppercase tracking-wider relative z-10">
                        <Activity className="w-4 h-4 text-red-500 animate-pulse" /> Dataset Anomalies
                      </h3>
                      <div className="flex-1 overflow-y-auto space-y-3 pr-2 relative z-10 custom-scrollbar">
                        {anomalies.map((anom, i) => (
                          <div key={i} className="bg-[#2c2c2e]/50 p-3 rounded-2xl flex items-start gap-3 border border-red-500/20 hover:border-red-500/50 transition-colors">
                            <div className="w-2 h-2 rounded-full bg-red-500 mt-1.5 shrink-0 shadow-[0_0_8px_#ef4444]" />
                            <div>
                              <div className="flex justify-between items-start">
                                <span className="font-medium text-white text-xs">{anom.region}</span>
                              </div>
                              <p className="text-[11px] text-red-300 mt-1 font-mono">{anom.issue}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="glass-panel relative flex h-48 flex-col overflow-hidden rounded-3xl border border-white/5 bg-[#1c1c1e]/60 p-5">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/10 blur-2xl rounded-full"></div>
                      <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2 uppercase tracking-wider relative z-10">
                        <Bot className="w-4 h-4 text-blue-400" /> AI Daily Briefing
                      </h3>
                      <div className="flex-1 overflow-y-auto custom-scrollbar pr-2 relative z-10">
                         {liveTelemetry ? (
                           <p className="text-sm text-gray-300 leading-relaxed">
                             Live atmospheric scan of <span className="font-bold text-white">{liveTelemetry.city}</span> completed. Current core temperature is <span className="text-blue-400 font-mono">{liveTelemetry.temperature}°C</span>. The regional risk vector stands at <span className="text-red-400 font-mono">{liveTelemetry.risk_score}/100</span>. {liveTelemetry.status === 'Critical' ? "IMMEDIATE EVACUATION OR ADAPTATION PROTOCOLS RECOMMENDED." : "Conditions remain within operational tolerances."}
                           </p>
                         ) : (
                           <p className="text-sm text-gray-300 leading-relaxed">
                             Global temperature indices are up by 0.4°C this month. Our LSTM ensemble models suggest maintaining high alert for the Pacific coastal regions. Recommend prioritizing resource allocation to urban heat centers.
                           </p>
                         )}
                      </div>
                    </div>
                  </div>

                  <div className="glass-panel flex min-h-[22rem] flex-col rounded-3xl border border-white/5 bg-[#1c1c1e]/60 p-4 sm:p-6 lg:col-span-2 lg:min-h-0">
                    <h3 className="text-sm font-semibold text-white mb-4">Live Timeseries Overview</h3>
                    <div className="flex-1 bg-black/30 rounded-2xl overflow-hidden flex items-center justify-center">
                      {chartData ? (
                        <Plot
                          data={[
                            { x: chartData.x, y: chartData.y, type: 'scatter', mode: 'lines', marker: {color: '#0a84ff'}, line: {shape: 'spline', smoothing: 1.3} }
                          ]}
                          layout={{ autosize: true, paper_bgcolor: 'transparent', plot_bgcolor: 'transparent', font: { color: '#8e8e93' }, margin: { l: 40, r: 20, t: 20, b: 40 }, xaxis: { showgrid: false }, yaxis: { gridcolor: '#2c2c2e' } }}
                          useResizeHandler={true}
                          style={{width: '100%', height: '100%'}}
                          config={{ displayModeBar: false }}
                        />
                      ) : <Loader2 className="w-8 h-8 text-gray-500 animate-spin" />}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'prediction' && (
              <motion.div 
                key="prediction"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col gap-6"
              >
                {/* ── Header ── */}
                <div className="glass-panel px-8 py-6 rounded-3xl border border-white/5 bg-[#141415]/90 backdrop-blur-3xl relative overflow-hidden shadow-xl">
                  <div className="flex flex-wrap justify-between items-center gap-6 relative z-10">
                    <div>
                      <h2 className="text-3xl font-semibold text-white tracking-tight flex items-center gap-3">
                        <Activity className="w-8 h-8 text-blue-500" /> Advanced Heatwave AI Engine
                      </h2>
                      <p className="text-gray-400 mt-1.5 text-sm">
                        City-aware, class-balanced heatwave forecasts validated against later years ({featureImportance?.n_features || 18} model features).
                      </p>
                    </div>

                    {/* Model stat pills */}
                    <div className="flex flex-wrap gap-2">
                      <span className="px-3 py-1.5 bg-[#2c2c2e] text-blue-400 text-xs font-bold rounded-lg border border-blue-500/30 uppercase tracking-widest flex items-center gap-2">
                        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" /> Balanced Random Forest
                      </span>
                      {featureImportance?.precision != null && (
                        <span className="px-3 py-1.5 bg-green-500/10 text-green-400 text-xs font-bold rounded-lg border border-green-500/30 uppercase tracking-widest flex items-center gap-2">
                          <Cpu className="w-3 h-3" /> {featureImportance.precision}% Precision
                        </span>
                      )}
                      {featureImportance?.recall != null && (
                        <span className="px-3 py-1.5 bg-orange-500/10 text-orange-300 text-xs font-bold rounded-lg border border-orange-500/30 uppercase tracking-widest flex items-center gap-2">
                          <Activity className="w-3 h-3" /> {featureImportance.recall}% Recall
                        </span>
                      )}
                      {featureImportance?.validation_start_year != null && (
                        <span className="px-3 py-1.5 bg-[#2c2c2e] text-gray-300 text-xs font-bold rounded-lg border border-white/10 uppercase tracking-widest flex items-center gap-2">
                          Temporal holdout {featureImportance.validation_start_year}–{featureImportance.validation_end_year}
                        </span>
                      )}
                      {featureImportance?.n_features && (
                        <span className="px-3 py-1.5 bg-purple-500/10 text-purple-400 text-xs font-bold rounded-lg border border-purple-500/30 uppercase tracking-widest flex items-center gap-2">
                          <BarChart2 className="w-3 h-3" /> {featureImportance.n_features} Features
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Dataset heatwave quick stats */}
                  {heatwaveStats && (
                    <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
                      {[
                        { label: "Heatwave Days", value: heatwaveStats.total_heatwave_days?.toLocaleString(), color: "text-red-400" },
                        { label: "Prevalence", value: `${heatwaveStats.heatwave_pct}%`, color: "text-orange-400" },
                        { label: "Avg Heatwave Tmax", value: `${heatwaveStats.avg_tmax_heatwave}°C`, color: "text-yellow-400" },
                        { label: "All-Time Record", value: `${heatwaveStats.max_tmax_ever}°C`, color: "text-red-500" },
                      ].map((stat) => (
                        <div key={stat.label} className="bg-white/5 rounded-2xl p-3 border border-white/5">
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">{stat.label}</p>
                          <p className={clsx("text-xl font-bold mt-1", stat.color)}>{stat.value ?? "--"}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ── Body: search + charts ── */}
                <div className="flex-1 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-1">

                  {/* Search bar */}
                  <div className="w-full max-w-xl">
                    <div className="relative">
                      <input 
                        type="text"
                        value={livePredictCity}
                        onChange={(e) => setLivePredictCity(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleLivePredict()}
                        placeholder="Enter city to generate 7-day heatwave risk analysis..."
                        className="w-full bg-[#1c1c1e] border border-white/10 rounded-2xl pl-12 pr-16 py-4 text-white placeholder:text-gray-500 outline-none focus:border-blue-500/50 transition-colors shadow-inner"
                      />
                      <MapPin className="w-5 h-5 text-gray-500 absolute left-4 top-4" />
                      <button 
                        onClick={handleLivePredict}
                        disabled={!livePredictCity.trim() || isLivePredicting}
                        className="absolute right-2 top-2 p-2 bg-blue-600 text-white rounded-xl hover:bg-blue-500 transition-colors disabled:opacity-50"
                      >
                        {isLivePredicting ? <Loader2 className="w-5 h-5 animate-spin" /> : <ChevronRight className="w-5 h-5" />}
                      </button>
                    </div>
                    {predictionModelStatus && (
                      <p className="text-xs text-gray-500 mt-2 font-mono pl-1">{predictionModelStatus}</p>
                    )}
                  </div>

                  {/* Prediction cards */}
                  {isLivePredicting ? (
                    <div className="flex flex-col items-center justify-center py-20">
                      <div className="relative">
                        <div className="w-20 h-20 rounded-full border-4 border-blue-500/30 border-t-blue-500 animate-spin" />
                        <Activity className="w-8 h-8 text-blue-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                      </div>
                      <p className="text-white text-lg font-medium tracking-wide mt-6">Model Inferencing...</p>
                      <p className="text-gray-500 text-sm mt-2">Evaluating live Open-Meteo data with the city-aware, class-balanced heatwave model</p>
                    </div>
                  ) : livePredictions.length > 0 ? (
                    <motion.div 
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col gap-6"
                    >
                      {/* 7-day prediction grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {livePredictions.map((pred: any, i: number) => {
                          const isHW = pred.is_heatwave;
                          const isElev = pred.risk_prob > 30;
                          const sev = pred.severity || "Normal";
                          const sevColor = sev === "Severe" ? "text-red-500" : sev === "Moderate" ? "text-orange-400" : "text-green-500";
                          return (
                            <motion.div
                              key={i}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: i * 0.05 }}
                              className={clsx(
                                "p-5 rounded-3xl border relative overflow-hidden transition-transform hover:scale-[1.02] cursor-default",
                                isHW ? "bg-red-500/10 border-red-500/30 shadow-[0_0_30px_rgba(239,68,68,0.1)]" :
                                isElev ? "bg-orange-500/10 border-orange-500/30" : "bg-[#1c1c1e] border-white/10"
                              )}
                            >
                              {isHW && <div className="absolute top-0 right-0 w-28 h-28 bg-red-500/20 blur-2xl rounded-full pointer-events-none" />}

                              {/* Date + icon */}
                              <div className="flex justify-between items-start mb-3">
                                <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                                  {new Date(pred.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                </span>
                                {isHW
                                  ? <ShieldAlert className="w-5 h-5 text-red-500 animate-pulse" />
                                  : isElev ? <AlertTriangle className="w-5 h-5 text-orange-400" />
                                  : <Thermometer className="w-5 h-5 text-gray-500" />}
                              </div>

                              {/* Probability */}
                              <p className="text-xs text-gray-500 font-medium mb-0.5">Heatwave Probability</p>
                              <div className="flex items-end gap-1 mb-3">
                                <span className={clsx("text-4xl font-bold tracking-tighter",
                                  isHW ? "text-red-400" : isElev ? "text-orange-400" : "text-white"
                                )}>{pred.risk_prob}%</span>
                              </div>

                              {/* Probability bar */}
                              <div className="w-full h-1.5 bg-white/10 rounded-full mb-3 overflow-hidden">
                                <div
                                  className={clsx("h-full rounded-full transition-all duration-700",
                                    isHW ? "bg-red-500" : isElev ? "bg-orange-400" : "bg-green-500"
                                  )}
                                  style={{ width: `${pred.risk_prob}%` }}
                                />
                              </div>

                              {/* Temp details */}
                              <div className="flex justify-between text-xs text-gray-500 mb-3">
                                <span>↑ {pred.tmax}°C</span>
                                <span>↓ {pred.tmin}°C</span>
                                <span>🌧 {pred.rain}mm</span>
                              </div>

                              {/* Status + severity */}
                              <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                                <span className={clsx("text-xs font-bold uppercase tracking-widest",
                                  isHW ? "text-red-500" : isElev ? "text-orange-500" : "text-green-500"
                                )}>
                                  {isHW ? "CRITICAL ALERT" : isElev ? "ELEVATED RISK" : "NOMINAL"}
                                </span>
                                <span className={clsx("text-[10px] font-bold uppercase tracking-widest", sevColor)}>{sev}</span>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>

                      {/* Feature Importance chart */}
                      {featureImportance?.features?.length > 0 && (
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-[#1c1c1e]/80">
                          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2 uppercase tracking-wider">
                            <BarChart2 className="w-4 h-4 text-purple-400" /> Feature Importance — Heatwave Model
                          </h3>
                          <p className="text-xs text-gray-500 mb-4">Relative contribution of weather, calendar, and city inputs to the balanced heatwave classifier</p>
                          <div className="h-56">
                            <Plot
                              data={[{
                                type: 'bar',
                                x: featureImportance.importances,
                                y: featureImportance.features,
                                orientation: 'h',
                                marker: {
                                  color: featureImportance.importances.map((v: number) =>
                                    v > 20 ? '#ef4444' : v > 10 ? '#f59e0b' : '#8b5cf6'
                                  ),
                                  line: { width: 0 }
                                },
                                text: featureImportance.importances.map((v: number) => `${v}%`),
                                textposition: 'outside',
                              }]}
                              layout={{
                                autosize: true,
                                paper_bgcolor: 'transparent',
                                plot_bgcolor: 'transparent',
                                font: { color: '#8e8e93', size: 11 },
                                margin: { l: 110, r: 60, t: 10, b: 30 },
                                xaxis: { showgrid: false, zeroline: false, showticklabels: false },
                                yaxis: { showgrid: false, autorange: 'reversed' },
                                bargap: 0.35,
                              }}
                              useResizeHandler={true}
                              style={{ width: '100%', height: '100%' }}
                              config={{ displayModeBar: false }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Heatwave by month chart */}
                      {heatwaveStats?.heatwave_by_month && (
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-[#1c1c1e]/80">
                          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2 uppercase tracking-wider">
                            <TrendingUp className="w-4 h-4 text-orange-400" /> Heatwave Frequency by Month — Historical Dataset
                          </h3>
                          <p className="text-xs text-gray-500 mb-4">Total heatwave days per calendar month across entire dataset</p>
                          <div className="h-48">
                            <Plot
                              data={[{
                                type: 'bar',
                                x: heatwaveStats.heatwave_by_month.months,
                                y: heatwaveStats.heatwave_by_month.counts,
                                marker: {
                                  color: heatwaveStats.heatwave_by_month.counts.map((v: number) =>
                                    v > 500 ? '#ef4444' : v > 200 ? '#f59e0b' : '#3b82f6'
                                  ),
                                },
                              }]}
                              layout={{
                                autosize: true,
                                paper_bgcolor: 'transparent',
                                plot_bgcolor: 'transparent',
                                font: { color: '#8e8e93', size: 11 },
                                margin: { l: 40, r: 20, t: 10, b: 30 },
                                xaxis: { showgrid: false },
                                yaxis: { gridcolor: '#2c2c2e', showgrid: true },
                              }}
                              useResizeHandler={true}
                              style={{ width: '100%', height: '100%' }}
                              config={{ displayModeBar: false }}
                            />
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ) : (
                    <div className="flex-1 flex flex-col gap-6">
                      {/* Empty state */}
                      <div className="flex flex-col items-center justify-center py-12 text-center opacity-40">
                        <Radar className="w-16 h-16 text-gray-500 mx-auto mb-6" />
                        <p className="text-white text-xl font-medium mb-2">Awaiting Target Designation</p>
                        <p className="text-gray-400 text-sm max-w-md">Enter a city above to run live 7-day heatwave forecasts with the city-aware, class-balanced model.</p>
                      </div>

                      {/* Feature importance even before prediction */}
                      {featureImportance?.features?.length > 0 && (
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-[#1c1c1e]/80">
                          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2 uppercase tracking-wider">
                            <BarChart2 className="w-4 h-4 text-purple-400" /> Feature Importance — Heatwave Model
                          </h3>
                          <p className="text-xs text-gray-500 mb-4">Relative contribution of weather, calendar, and city inputs to the balanced heatwave classifier</p>
                          <div className="h-56">
                            <Plot
                              data={[{
                                type: 'bar',
                                x: featureImportance.importances,
                                y: featureImportance.features,
                                orientation: 'h',
                                marker: {
                                  color: featureImportance.importances.map((v: number) =>
                                    v > 20 ? '#ef4444' : v > 10 ? '#f59e0b' : '#8b5cf6'
                                  ),
                                  line: { width: 0 }
                                },
                                text: featureImportance.importances.map((v: number) => `${v}%`),
                                textposition: 'outside',
                              }]}
                              layout={{
                                autosize: true,
                                paper_bgcolor: 'transparent',
                                plot_bgcolor: 'transparent',
                                font: { color: '#8e8e93', size: 11 },
                                margin: { l: 110, r: 60, t: 10, b: 30 },
                                xaxis: { showgrid: false, zeroline: false, showticklabels: false },
                                yaxis: { showgrid: false, autorange: 'reversed' },
                                bargap: 0.35,
                              }}
                              useResizeHandler={true}
                              style={{ width: '100%', height: '100%' }}
                              config={{ displayModeBar: false }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Heatwave by month — always visible */}
                      {heatwaveStats?.heatwave_by_month && (
                        <div className="glass-panel p-6 rounded-3xl border border-white/5 bg-[#1c1c1e]/80">
                          <h3 className="text-sm font-semibold text-white mb-1 flex items-center gap-2 uppercase tracking-wider">
                            <TrendingUp className="w-4 h-4 text-orange-400" /> Heatwave Frequency by Month
                          </h3>
                          <p className="text-xs text-gray-500 mb-4">Total heatwave days per calendar month across entire dataset</p>
                          <div className="h-48">
                            <Plot
                              data={[{
                                type: 'bar',
                                x: heatwaveStats.heatwave_by_month.months,
                                y: heatwaveStats.heatwave_by_month.counts,
                                marker: {
                                  color: heatwaveStats.heatwave_by_month.counts.map((v: number) =>
                                    v > 500 ? '#ef4444' : v > 200 ? '#f59e0b' : '#3b82f6'
                                  ),
                                },
                              }]}
                              layout={{
                                autosize: true,
                                paper_bgcolor: 'transparent',
                                plot_bgcolor: 'transparent',
                                font: { color: '#8e8e93', size: 11 },
                                margin: { l: 40, r: 20, t: 10, b: 30 },
                                xaxis: { showgrid: false },
                                yaxis: { gridcolor: '#2c2c2e', showgrid: true },
                              }}
                              useResizeHandler={true}
                              style={{ width: '100%', height: '100%' }}
                              config={{ displayModeBar: false }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeView === 'vizlab' && (
              <motion.div 
                key="vizlab"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#1c1c1e]/80 h-full flex flex-col">
                  <h2 className="text-2xl font-semibold text-white tracking-tight mb-2">Geospatial Heatmapping</h2>
                  <p className="text-gray-400 text-sm mb-6">Visualizing top cities extracted directly from your dataset onto the globe.</p>
                  <div className="flex-1 bg-black/50 rounded-2xl border border-white/5 flex items-center justify-center overflow-hidden p-4">
                     {geoData ? (
                        <Plot
                          data={[
                            {
                              type: 'scattergeo',
                              lon: geoData.cities.map((c:any) => c.lon),
                              lat: geoData.cities.map((c:any) => c.lat),
                              text: geoData.cities.map((c:any) => `${c.city}: ${round(c.temp)}°C`),
                              marker: {
                                size: geoData.cities.map((c:any) => c.temp / 2),
                                color: geoData.cities.map((c:any) => c.temp),
                                colorscale: 'Hot',
                                showscale: true,
                                line: { width: 1, color: 'black' }
                              }
                            }
                          ]}
                          layout={{
                            geo: {
                              projection: { type: 'orthographic' },
                              showland: true,
                              landcolor: 'rgb(28, 28, 30)',
                              oceancolor: 'rgb(0, 0, 0)',
                              showocean: true,
                              bgcolor: 'transparent'
                            },
                            autosize: true,
                            paper_bgcolor: 'transparent',
                            margin: { l: 0, r: 0, t: 0, b: 0 },
                          }}
                          useResizeHandler={true}
                          style={{width: '100%', height: '100%'}}
                        />
                      ) : (
                        <Loader2 className="w-10 h-10 text-gray-500 animate-spin" />
                      )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="h-full flex items-center justify-center"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#1c1c1e]/60 w-full max-w-md">
                  <h2 className="text-2xl font-semibold text-white mb-6">System Preferences</h2>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium text-gray-400 mb-2 flex items-center gap-2">
                        <Key className="w-4 h-4" /> Gemini AI API Key
                      </label>
                      <input 
                        type="password"
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder="Paste Google Gemini Key Here"
                        className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-white/30"
                      />
                      <p className="text-xs text-gray-500 mt-2">Required for True Generative AI features in the assistant.</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'futurecity' && (
              <motion.div 
                key="futurecity"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#141415]/90 backdrop-blur-3xl flex-1 flex flex-col relative overflow-hidden shadow-2xl">
                  {/* Grid Background Effect */}
                  <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'linear-gradient(rgba(255, 255, 255, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255, 255, 255, 0.1) 1px, transparent 1px)', backgroundSize: '40px 40px', transform: 'perspective(500px) rotateX(60deg) scale(2)', transformOrigin: 'top center' }}></div>

                  {/* Heat/Water Overlays */}
                  <div className={clsx("absolute inset-0 mix-blend-screen transition-all duration-1000", simYear === 2050 ? "opacity-100" : "opacity-0")}>
                    <div className="absolute bottom-0 left-10 w-[500px] h-[500px] bg-blue-600/30 blur-[120px] rounded-full animate-pulse"></div>
                    <div className="absolute top-20 right-20 w-[400px] h-[400px] bg-red-600/20 blur-[100px] rounded-full animate-pulse" style={{ animationDelay: '1s' }}></div>
                  </div>

                  <div className="relative z-10 flex justify-between items-start mb-8">
                    <div>
                      <h2 className="text-4xl font-bold text-white tracking-tight uppercase flex items-center gap-3">
                        <Building2 className="w-8 h-8 text-blue-500" /> Projected Urban Simulation
                      </h2>
                      <p className="text-gray-400 mt-2 font-mono tracking-widest text-sm">TARGET LOCATION: CHENNAI, INDIA</p>
                    </div>
                    
                    <div className="flex bg-[#2c2c2e] p-1 rounded-2xl border border-white/10 shadow-inner">
                      <button 
                        onClick={() => setSimYear(2024)} 
                        className={clsx("px-6 py-2 rounded-xl text-sm font-bold tracking-wider transition-all", simYear === 2024 ? "bg-white text-black shadow-lg" : "text-gray-400 hover:text-white")}
                      >
                        CURRENT (2024)
                      </button>
                      <button 
                        onClick={() => setSimYear(2050)} 
                        className={clsx("px-6 py-2 rounded-xl text-sm font-bold tracking-wider transition-all", simYear === 2050 ? "bg-red-600 text-white shadow-[0_0_20px_rgba(220,38,38,0.5)]" : "text-gray-400 hover:text-white")}
                      >
                        SIMULATE 2050
                      </button>
                    </div>
                  </div>

                  {/* Holographic Content */}
                  <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-8 relative z-10">
                    <div className="lg:col-span-2 flex items-center justify-center relative">
                      {/* Holographic Map Representation */}
                      <div className="w-full max-w-2xl aspect-square relative flex items-center justify-center">
                        {/* Outer rings */}
                        <div className={clsx("absolute inset-0 rounded-full border border-blue-500/30 transition-transform duration-1000", simYear === 2050 ? "scale-110 border-red-500/50" : "")}></div>
                        <div className={clsx("absolute inset-10 rounded-full border border-blue-400/20 border-dashed animate-[spin_60s_linear_infinite] transition-colors duration-1000", simYear === 2050 ? "border-red-400/40" : "")}></div>
                        
                        <div className="relative z-10 text-center">
                          <Activity className={clsx("w-20 h-20 mx-auto mb-4 transition-colors duration-1000", simYear === 2050 ? "text-red-500 animate-bounce" : "text-blue-500")} />
                          <h3 className="text-2xl font-bold text-white tracking-widest uppercase">Central Grid</h3>
                          <p className={clsx("text-sm font-mono mt-2 transition-colors duration-1000", simYear === 2050 ? "text-red-400" : "text-blue-400")}>
                            {simYear === 2050 ? 'CRITICAL INSTABILITY DETECTED' : 'SYSTEMS NOMINAL'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-6 justify-center">
                      {/* Cinematic Cards */}
                      <div className={clsx("glass-panel p-6 rounded-2xl border transition-all duration-700 relative overflow-hidden", simYear === 2050 ? "border-blue-500/50 bg-blue-900/20" : "border-white/5 bg-[#1c1c1e]/60")}>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-bold text-blue-400 uppercase tracking-widest">Sea Level Rise</span>
                          <Droplets className="w-4 h-4 text-blue-400" />
                        </div>
                        <div className="text-3xl font-bold text-white mb-1">
                          {simYear === 2050 ? "+0.8m" : "+0.0m"}
                        </div>
                        <p className="text-xs text-gray-400">
                          {simYear === 2050 ? "Critical coastal inundation expected in Adyar and Besant Nagar." : "Baseline tidal levels. No immediate coastal threat."}
                        </p>
                      </div>

                      <div className={clsx("glass-panel p-6 rounded-2xl border transition-all duration-700 delay-100 relative overflow-hidden", simYear === 2050 ? "border-red-500/50 bg-red-900/20" : "border-white/5 bg-[#1c1c1e]/60")}>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-bold text-red-400 uppercase tracking-widest">Urban Heat Island</span>
                          <Thermometer className="w-4 h-4 text-red-400" />
                        </div>
                        <div className="text-3xl font-bold text-white mb-1">
                          {simYear === 2050 ? "+4.2°C" : "Baseline"}
                        </div>
                        <p className="text-xs text-gray-400">
                          {simYear === 2050 ? "Lethal heatwave intensity concentrating in Velachery and T Nagar." : "Temperature within seasonal operational parameters."}
                        </p>
                      </div>

                      <div className={clsx("glass-panel p-6 rounded-2xl border transition-all duration-700 delay-200 relative overflow-hidden", simYear === 2050 ? "border-orange-500/50 bg-orange-900/20" : "border-white/5 bg-[#1c1c1e]/60")}>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-bold text-orange-400 uppercase tracking-widest">Water Scarcity</span>
                          <AlertOctagon className="w-4 h-4 text-orange-400" />
                        </div>
                        <div className="text-3xl font-bold text-white mb-1">
                          {simYear === 2050 ? "Level 4" : "Level 1"}
                        </div>
                        <p className="text-xs text-gray-400">
                          {simYear === 2050 ? "Severe groundwater depletion. Critical stress on municipal reservoirs." : "Standard water distribution functioning."}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'weather' && (
              <motion.div 
                key="weather"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#141415]/80 backdrop-blur-3xl flex-1 flex flex-col relative overflow-hidden shadow-2xl">
                  <div className="flex justify-between items-start mb-8 relative z-10">
                    <div>
                      <h2 className="text-4xl font-bold text-white tracking-tight flex items-center gap-3">
                        <CloudRain className="w-8 h-8 text-blue-400" /> Live Global Weather
                      </h2>
                      <p className="text-gray-400 mt-2 font-medium">Real-time meteorological telemetry via Open-Meteo.</p>
                    </div>
                    <div className="relative">
                      <input 
                        type="text"
                        value={weatherCity}
                        onChange={(e) => setWeatherCity(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearchWeather()}
                        placeholder="Search any city..."
                        className="w-72 bg-[#1c1c1e]/80 border border-white/10 rounded-full pl-12 pr-5 py-3 text-white placeholder:text-gray-500 outline-none focus:border-blue-500/50 transition-all shadow-inner"
                      />
                      <Search className="w-5 h-5 text-gray-400 absolute left-4 top-3" />
                      {isSearchingWeather && <Loader2 className="w-5 h-5 text-blue-500 animate-spin absolute right-4 top-3" />}
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center relative z-10">
                    {weatherData ? (
                      <div className="w-full max-w-4xl animate-in fade-in zoom-in duration-500">
                        <div className="glass-panel p-10 rounded-[3rem] border border-white/10 bg-gradient-to-br from-[#2c2c2e]/80 to-[#1c1c1e]/90 shadow-2xl relative overflow-hidden">
                          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full mix-blend-screen pointer-events-none" />
                          <div className="flex flex-col md:flex-row justify-between items-center gap-10">
                            <div className="text-center md:text-left">
                              <h3 className="text-5xl font-bold text-white tracking-tight mb-2 flex items-center gap-2 justify-center md:justify-start">
                                <MapPin className="w-8 h-8 text-blue-500" /> {weatherData.name}
                              </h3>
                              <p className="text-xl text-gray-400 font-medium uppercase tracking-widest">{weatherData.country}</p>
                              <div className="text-8xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-gray-500 mt-6 tracking-tighter">
                                {Math.round(weatherData.current.temperature_2m)}°
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4">
                              <div className="bg-black/30 p-5 rounded-3xl border border-white/5 flex flex-col items-center justify-center min-w[120px]">
                                <Wind className="w-6 h-6 text-blue-300 mb-2" />
                                <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Wind</span>
                                <span className="text-xl font-bold text-white mt-1">{weatherData.current.wind_speed_10m} <span className="text-sm">km/h</span></span>
                              </div>
                              <div className="bg-black/30 p-5 rounded-3xl border border-white/5 flex flex-col items-center justify-center min-w[120px]">
                                <Droplets className="w-6 h-6 text-blue-400 mb-2" />
                                <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Humidity</span>
                                <span className="text-xl font-bold text-white mt-1">{weatherData.current.relative_humidity_2m}%</span>
                              </div>
                              <div className="bg-black/30 p-5 rounded-3xl border border-white/5 flex flex-col items-center justify-center min-w[120px]">
                                <Thermometer className="w-6 h-6 text-red-400 mb-2" />
                                <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Feels Like</span>
                                <span className="text-xl font-bold text-white mt-1">{Math.round(weatherData.current.apparent_temperature)}°</span>
                              </div>
                              <div className="bg-black/30 p-5 rounded-3xl border border-white/5 flex flex-col items-center justify-center min-w[120px]">
                                <CloudRain className="w-6 h-6 text-purple-400 mb-2" />
                                <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Precip</span>
                                <span className="text-xl font-bold text-white mt-1">{weatherData.current.precipitation} <span className="text-sm">mm</span></span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center opacity-50">
                        <CloudRain className="w-24 h-24 text-gray-500 mx-auto mb-6" />
                        <p className="text-xl text-gray-400 font-medium">Search for a city to initialize telemetry</p>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'spaceweather' && (
              <motion.div 
                key="spaceweather"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#141415]/80 backdrop-blur-3xl flex-1 flex flex-col relative overflow-hidden shadow-2xl">
                  <div className="absolute top-[-50px] right-[-50px] w-96 h-96 bg-yellow-500/10 blur-[100px] rounded-full pointer-events-none" />
                  
                  <div className="flex justify-between items-start mb-8 relative z-10">
                    <div>
                      <h2 className="text-4xl font-bold text-white tracking-tight flex items-center gap-3">
                        <Sunrise className="w-8 h-8 text-yellow-400 animate-pulse" /> Orbital Space Weather
                      </h2>
                      <p className="text-gray-400 mt-2 font-medium">Heliophysics & Exoplanetary Telemetry Scan</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-yellow-400 bg-yellow-500/10 px-4 py-2 rounded-full border border-yellow-500/20">
                        <Satellite className="w-4 h-4" /> Deep Space Link Active
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center relative z-10 text-center">
                    <div className="p-10 rounded-[3rem] bg-black/40 border border-white/10 shadow-2xl relative overflow-hidden w-full max-w-4xl">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="flex flex-col items-center justify-center p-6 bg-white/5 rounded-3xl border border-white/10 hover:bg-white/10 transition-colors">
                          <Sunrise className="w-12 h-12 text-yellow-500 mb-4" />
                          <h3 className="text-xl font-bold text-white mb-1">Solar Flare Risk</h3>
                          <p className="text-3xl font-black text-red-500 mb-2">CLASS X2.3</p>
                          <span className="text-xs text-gray-400 uppercase tracking-widest">High Probability</span>
                        </div>
                        <div className="flex flex-col items-center justify-center p-6 bg-white/5 rounded-3xl border border-white/10 hover:bg-white/10 transition-colors">
                          <Activity className="w-12 h-12 text-blue-500 mb-4" />
                          <h3 className="text-xl font-bold text-white mb-1">Geomagnetic Storm</h3>
                          <p className="text-3xl font-black text-orange-400 mb-2">KP INDEX 7</p>
                          <span className="text-xs text-gray-400 uppercase tracking-widest">Moderate Disruption</span>
                        </div>
                        <div className="flex flex-col items-center justify-center p-6 bg-white/5 rounded-3xl border border-white/10 hover:bg-white/10 transition-colors">
                          <Radar className="w-12 h-12 text-purple-500 mb-4 animate-spin" style={{ animationDuration: '4s' }} />
                          <h3 className="text-xl font-bold text-white mb-1">Orbital Debris</h3>
                          <p className="text-3xl font-black text-white mb-2">24 New Items</p>
                          <span className="text-xs text-gray-400 uppercase tracking-widest">Tracking...</span>
                        </div>
                      </div>
                      <div className="mt-8 p-6 bg-yellow-500/10 border border-yellow-500/20 rounded-2xl text-left">
                        <h4 className="text-yellow-400 font-bold mb-2 flex items-center gap-2"><AlertTriangle className="w-5 h-5"/> WARNING: CME DETECTED</h4>
                        <p className="text-gray-300 text-sm">A Coronal Mass Ejection (CME) was detected 4 hours ago. Estimated impact on Earth's magnetosphere within 48 hours. Communication satellites in GEO and LEO may experience minor disruptions. Aurora borealis expected to be visible at mid-latitudes.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'earthquakes' && (
              <motion.div 
                key="earthquakes"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#141415]/80 backdrop-blur-3xl flex-1 flex flex-col relative overflow-hidden shadow-2xl">
                  <div className="flex justify-between items-start mb-8 relative z-10">
                    <div>
                      <h2 className="text-4xl font-bold text-white tracking-tight flex items-center gap-3">
                        <RadioTower className="w-8 h-8 text-orange-500 animate-pulse" /> Global Earthquake Radar
                      </h2>
                      <p className="text-gray-400 mt-2 font-medium">Real-time seismic telemetry (USGS feed)</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-orange-500 bg-orange-500/10 px-4 py-2 rounded-full border border-orange-500/20">
                        <div className="w-2 h-2 rounded-full bg-orange-500 animate-ping" /> Live Monitoring
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 overflow-hidden flex flex-col bg-black/40 rounded-[2rem] border border-white/5 p-2 relative z-10">
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                      {earthquakes.length > 0 ? earthquakes.map((eq: any, i: number) => {
                        const mag = eq.properties.mag;
                        const isSevere = mag >= 5.0;
                        const isModerate = mag >= 3.0 && mag < 5.0;
                        return (
                          <div key={i} className={clsx(
                            "p-5 rounded-2xl border flex items-center justify-between transition-all hover:scale-[1.01]",
                            isSevere ? "bg-red-500/10 border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.1)]" : 
                            isModerate ? "bg-orange-500/10 border-orange-500/20" : "bg-white/5 border-white/5"
                          )}>
                            <div className="flex items-center gap-5">
                              <div className={clsx(
                                "w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold shadow-inner",
                                isSevere ? "bg-red-500 text-white" : isModerate ? "bg-orange-500 text-white" : "bg-gray-700 text-gray-300"
                              )}>
                                {mag.toFixed(1)}
                              </div>
                              <div>
                                <h4 className={clsx("text-lg font-bold tracking-tight", isSevere ? "text-red-400" : isModerate ? "text-orange-400" : "text-gray-300")}>
                                  {eq.properties.place}
                                </h4>
                                <p className="text-sm text-gray-500 font-medium mt-1 flex items-center gap-2">
                                  <Clock className="w-3 h-3" /> {new Date(eq.properties.time).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            <a href={eq.properties.url} target="_blank" rel="noreferrer" className="p-3 bg-black/50 hover:bg-black/80 rounded-xl text-gray-400 hover:text-white transition-colors border border-white/5">
                              <ChevronRight className="w-5 h-5" />
                            </a>
                          </div>
                        );
                      }) : (
                        <div className="h-full flex flex-col items-center justify-center opacity-50">
                          <Activity className="w-16 h-16 text-gray-500 animate-pulse mb-4" />
                          <p className="text-gray-400">Scanning seismic data...</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'assistant' && (
              <motion.div 
                key="assistant"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col items-center justify-center p-4"
              >
                <div className="glass-panel w-full max-w-4xl h-full max-h-[800px] flex flex-col rounded-3xl border border-white/10 bg-[#141415]/80 shadow-2xl backdrop-blur-3xl overflow-hidden relative">
                  {/* Header */}
                  <div className="flex items-center justify-between p-6 border-b border-white/10 bg-black/20">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-blue-500/20 flex items-center justify-center text-blue-400 border border-blue-500/30">
                        <Bot className="w-6 h-6" />
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-white tracking-tight">Sentinel Intelligence Console</h2>
                        <p className="text-xs text-gray-400 font-mono mt-1">{apiKey ? 'API: ONLINE (GEMINI)' : 'API: OFFLINE (LOCAL INTELLIGENCE)'}</p>
                      </div>
                    </div>
                  </div>

                  {/* Chat Area */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                    {chatHistory.map((msg, idx) => (
                      <div key={idx} className={clsx("flex", msg.role === 'ai' ? "justify-start" : "justify-end")}>
                        <div className={clsx(
                          "max-w-[75%] p-5 rounded-3xl text-sm leading-relaxed shadow-lg",
                          msg.role === 'ai' 
                            ? "bg-[#2c2c2e]/80 text-gray-200 rounded-tl-sm border border-white/5" 
                            : "bg-blue-600 text-white rounded-tr-sm shadow-[0_0_15px_rgba(37,99,235,0.2)]"
                        )}>
                          {msg.text}
                        </div>
                      </div>
                    ))}
                    {isChatLoading && (
                      <div className="flex justify-start">
                        <div className="bg-[#2c2c2e]/80 p-5 rounded-3xl rounded-tl-sm border border-white/5 flex items-center gap-3">
                          <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
                          <span className="text-gray-400 text-sm font-medium">Synthesizing response...</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Input Area */}
                  <div className="p-6 bg-black/30 border-t border-white/5">
                    <div className="relative flex items-center">
                      <input 
                        type="text" 
                        value={chatMessage}
                        onChange={(e) => setChatMessage(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                        placeholder="Ask about your dataset anomalies or climate projections..." 
                        className="w-full bg-[#1c1c1e] border border-white/10 rounded-2xl pl-6 pr-16 py-5 text-white placeholder:text-gray-500 outline-none focus:border-blue-500/50 transition-colors shadow-inner" 
                      />
                      <button 
                        onClick={handleSendMessage} 
                        disabled={!chatMessage.trim() || isChatLoading}
                        className="absolute right-3 p-3 bg-white text-black rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Premium Module Views */}
            {['analysis', 'insights', 'simulator', 'risk'].includes(activeView) && isDatasetUploaded && (
              <motion.div 
                key={`unlocked-${activeView}`}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.4 }}
                className="h-full flex flex-col"
              >
                {isGenerating ? (
                  <div className="flex-1 flex items-center justify-center p-8">
                    <div className="text-center glass-panel p-16 rounded-[2.5rem] border border-white/10 bg-[#141415]/80 shadow-2xl backdrop-blur-3xl relative overflow-hidden w-full max-w-2xl">
                      <div className="absolute -inset-1 bg-gradient-to-tr from-green-600/20 to-blue-600/20 rounded-[2.5rem] blur-xl opacity-50 animate-pulse pointer-events-none"></div>
                      <div className="relative z-10 flex flex-col items-center">
                        <div className="w-24 h-24 bg-gradient-to-br from-green-500/20 to-emerald-500/20 rounded-[2rem] flex items-center justify-center mb-8 border border-white/10 shadow-inner">
                           <Loader2 className="w-12 h-12 text-green-400 animate-spin" />
                        </div>
                        <h2 className="text-4xl font-bold text-white capitalize tracking-tight mb-4">Processing Dataset...</h2>
                        <p className="text-gray-400 text-lg max-w-md mx-auto mb-8">
                          The AI model is currently extracting features and generating high-fidelity analytics for the {activeView.replace('-', ' ')} module.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="glass-panel p-8 rounded-3xl border border-white/5 bg-[#1c1c1e]/80 flex-1 flex flex-col overflow-y-auto custom-scrollbar shadow-2xl backdrop-blur-2xl">
                    <header className="flex justify-between items-end mb-8">
                      <div>
                        <h2 className="text-3xl font-semibold text-white tracking-tight capitalize">{activeView.replace('-', ' ')} Intelligence</h2>
                        <p className="text-gray-400 text-sm mt-1.5 flex items-center gap-2 font-medium">
                          <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                          Live Telemetry Linked &bull; Dataset Active
                        </p>
                      </div>
                      <div className="flex gap-3">
                        <button className="bg-[#2c2c2e] hover:bg-[#3c3c3e] px-4 py-2 rounded-xl text-sm font-medium transition-colors border border-white/10">Export Data</button>
                        <button onClick={handleExportPDF} className="bg-blue-600 hover:bg-blue-500 px-4 py-2 rounded-xl text-sm font-medium transition-colors shadow-[0_0_15px_rgba(37,99,235,0.3)]">Generate Report</button>
                      </div>
                    </header>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 shrink-0">
                      <MetricCard title="Data Points" value="1.4M" trend="Processed" status="success" icon={Activity} />
                      <MetricCard title="Confidence Level" value="98.2%" trend="High" status="success" icon={Radar} />
                      <MetricCard title="Anomalies Found" value="14" trend="Flagged" status="warning" icon={AlertOctagon} />
                      <MetricCard title="Predictive Horizon" value="2050" trend="Forecast" status="success" icon={Calendar} />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-[400px]">
                      <div className="lg:col-span-2 glass-panel p-6 rounded-3xl border border-white/5 bg-[#141415]/60 flex flex-col relative overflow-hidden">
                        <div className="absolute -top-10 -right-10 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full mix-blend-screen pointer-events-none"></div>
                        <h3 className="text-sm font-semibold text-white mb-4">{currentPlot.title}</h3>
                        <div className="flex-1 bg-black/40 rounded-2xl overflow-hidden flex items-center justify-center border border-white/5">
                           <Plot
                            data={currentPlot.data as any}
                            layout={{ autosize: true, paper_bgcolor: 'transparent', plot_bgcolor: 'transparent', font: { color: '#8e8e93' }, margin: { l: 40, r: 20, t: 20, b: 40 }, xaxis: { showgrid: false }, yaxis: { gridcolor: '#2c2c2e' }, showlegend: false }}
                            useResizeHandler={true}
                            style={{width: '100%', height: '100%'}}
                            config={{ displayModeBar: false }}
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-1 flex flex-col gap-6">
                        <div className="glass-panel p-6 flex-1 rounded-3xl border border-white/5 bg-[#141415]/60">
                           <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2 uppercase tracking-wider">
                            <Bot className="w-4 h-4 text-purple-400" /> Key Insights Generated
                          </h3>
                          <div className="space-y-4">
                            {localAnomalies.length > 0 ? localAnomalies.map((anom, idx) => (
                              <div key={idx} className={clsx("p-4 rounded-2xl border", 
                                anom.severity === 'critical' ? 'bg-red-500/10 border-red-500/30' : 
                                anom.severity === 'high' ? 'bg-orange-500/10 border-orange-500/30' : 
                                'bg-yellow-500/10 border-yellow-500/30'
                              )}>
                                <div className="flex justify-between items-center mb-2">
                                  <span className={clsx("text-xs font-bold px-2 py-0.5 rounded-sm uppercase tracking-widest",
                                    anom.severity === 'critical' ? 'bg-red-500/20 text-red-400' : 
                                    anom.severity === 'high' ? 'bg-orange-500/20 text-orange-400' : 
                                    'bg-yellow-500/20 text-yellow-400'
                                  )}>{anom.severity} Anomaly</span>
                                  <span className="text-xs text-gray-500 font-mono">{anom.timestamp}</span>
                                </div>
                                <p className="text-sm text-gray-300 leading-relaxed">{anom.explanation}</p>
                              </div>
                            )) : (
                              <>
                                <div className="bg-[#2c2c2e]/50 p-4 rounded-2xl border border-purple-500/20">
                                  <p className="text-sm text-gray-300">The uploaded dataset indicates a <span className="text-purple-400 font-bold">14% acceleration</span> in trend vectors compared to baseline models.</p>
                                </div>
                                <div className="bg-[#2c2c2e]/50 p-4 rounded-2xl border border-blue-500/20">
                                  <p className="text-sm text-gray-300">Predictive engine suggests high probability of localized events clustering in Q3.</p>
                                </div>
                                <div className="bg-[#2c2c2e]/50 p-4 rounded-2xl border border-green-500/20">
                                  <p className="text-sm text-gray-300">Data normalization completed with minimal loss. Telemetry is fully synced.</p>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* Climate Time Machine */}
            {activeView === 'timeline' && isDatasetUploaded && (
              <motion.div 
                key="timeline-module"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6 }}
                className="h-full flex flex-col relative overflow-hidden rounded-3xl shadow-2xl border border-white/5"
              >
                {/* Dynamic Backgrounds */}
                <div className={clsx("absolute inset-0 transition-opacity duration-1000", timeMachineYear < 2010 ? "opacity-100" : "opacity-0")} style={{ background: 'radial-gradient(circle at center, #023a66 0%, #000000 100%)' }}></div>
                <div className={clsx("absolute inset-0 transition-opacity duration-1000", timeMachineYear >= 2010 && timeMachineYear < 2040 ? "opacity-100" : "opacity-0")} style={{ background: 'radial-gradient(circle at center, #593504 0%, #000000 100%)' }}></div>
                <div className={clsx("absolute inset-0 transition-opacity duration-1000", timeMachineYear >= 2040 ? "opacity-100" : "opacity-0")} style={{ background: 'radial-gradient(circle at center, #660404 0%, #000000 100%)' }}></div>

                {/* Glitch Overlay Effect during change */}
                <motion.div 
                  key={timeMachineYear}
                  initial={{ opacity: 1, filter: 'blur(30px) hue-rotate(90deg)' }}
                  animate={{ opacity: 0, filter: 'blur(0px) hue-rotate(0deg)' }}
                  transition={{ duration: 1, ease: "easeOut" }}
                  className="absolute inset-0 bg-white/20 mix-blend-overlay pointer-events-none z-10"
                ></motion.div>

                <div className="relative z-20 flex-1 flex flex-col p-10">
                  <header className="mb-10 text-center">
                     <h2 className="text-4xl font-black text-white tracking-widest uppercase drop-shadow-lg flex items-center justify-center gap-4">
                       <Clock className="w-8 h-8 text-blue-400" /> Climate Time Machine
                     </h2>
                     <p className="text-gray-400 mt-2 font-mono tracking-widest text-sm">TEMPORAL RECONSTRUCTION ENGINE</p>
                  </header>

                  {/* Main Reconstruction Display */}
                  <div className="flex-1 flex flex-col items-center justify-center">
                    <motion.div 
                      key={`data-${timeMachineYear}`}
                      initial={{ scale: 0.9, opacity: 0, y: 20 }}
                      animate={{ scale: 1, opacity: 1, y: 0 }}
                      transition={{ duration: 0.8, delay: 0.1, type: "spring" }}
                      className="text-center w-full"
                    >
                      <div className="text-[120px] font-black text-white leading-none tracking-tighter drop-shadow-[0_0_30px_rgba(255,255,255,0.3)] mb-4">
                        {timeMachineYear}
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-12 max-w-5xl mx-auto">
                        <div className="glass-panel p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md shadow-xl transform hover:scale-105 transition-transform">
                          <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                            <Activity className="w-4 h-4" /> Atmospheric CO2
                          </h4>
                          <div className={clsx("text-5xl font-black mt-4", timeMachineYear < 2010 ? "text-blue-400" : timeMachineYear < 2040 ? "text-yellow-400" : "text-red-500")}>
                            {timeMachineYear === 1990 ? "354 ppm" : timeMachineYear === 2010 ? "390 ppm" : timeMachineYear === 2024 ? "425 ppm" : timeMachineYear === 2050 ? "510 ppm" : "600+ ppm"}
                          </div>
                        </div>
                        <div className="glass-panel p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md shadow-xl transform hover:scale-105 transition-transform">
                          <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                            <Thermometer className="w-4 h-4" /> Global Temp Anomaly
                          </h4>
                          <div className={clsx("text-5xl font-black mt-4", timeMachineYear < 2010 ? "text-blue-400" : timeMachineYear < 2040 ? "text-yellow-400" : "text-red-500")}>
                            {timeMachineYear === 1990 ? "+0.4°C" : timeMachineYear === 2010 ? "+0.7°C" : timeMachineYear === 2024 ? "+1.4°C" : timeMachineYear === 2050 ? "+2.2°C" : "+3.5°C"}
                          </div>
                        </div>
                        <div className="glass-panel p-8 rounded-3xl border border-white/10 bg-black/40 backdrop-blur-md shadow-xl transform hover:scale-105 transition-transform">
                          <h4 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-2 flex items-center justify-center gap-2">
                            <AlertOctagon className="w-4 h-4" /> System Status
                          </h4>
                          <div className={clsx("text-2xl font-black uppercase mt-6 tracking-wide", timeMachineYear < 2010 ? "text-blue-400" : timeMachineYear < 2040 ? "text-yellow-400" : "text-red-500 animate-pulse drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]")}>
                            {timeMachineYear === 1990 ? "Nominal" : timeMachineYear === 2010 ? "Elevated Warning" : timeMachineYear === 2024 ? "Critical Threat" : timeMachineYear === 2050 ? "Catastrophic" : "Irreversible Collapse"}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* Interactive Timeline Bar */}
                  <div className="mt-12 glass-panel p-8 rounded-[2rem] border border-white/10 bg-[#1c1c1e]/80 backdrop-blur-3xl shadow-2xl">
                    <div className="flex justify-between items-center relative px-8">
                      {/* Connecting Line */}
                      <div className="absolute left-8 right-8 top-1/2 h-1.5 bg-gray-800 -z-10 transform -translate-y-1/2 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-blue-500 via-yellow-500 to-red-600 opacity-50"></div>
                      </div>
                      
                      {[1990, 2010, 2024, 2050, 2080].map((year) => (
                        <button
                          key={year}
                          onClick={() => setTimeMachineYear(year)}
                          className="relative flex flex-col items-center group focus:outline-none"
                        >
                          <div className={clsx(
                            "w-8 h-8 rounded-full border-4 transition-all duration-500 relative z-10",
                            timeMachineYear === year 
                              ? "bg-white border-blue-500 scale-150 shadow-[0_0_30px_rgba(255,255,255,1)]" 
                              : "bg-black border-gray-600 group-hover:border-gray-400 group-hover:scale-110"
                          )}></div>
                          <span className={clsx(
                            "absolute top-12 text-sm font-bold tracking-widest transition-colors duration-300 whitespace-nowrap",
                            timeMachineYear === year ? "text-white" : "text-gray-500 group-hover:text-gray-300"
                          )}>
                            {year}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* Fallback Unlocked Notice */}
            {['analysis', 'insights', 'simulator', 'risk'].includes(activeView) && !isDatasetUploaded && (
              <motion.div 
                key="fallback"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="h-full flex items-center justify-center p-8"
              >
                <div className="relative w-full max-w-2xl">
                  {/* Glowing background effect */}
                  <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-[2.5rem] blur-xl opacity-30 animate-pulse"></div>
                  
                  <div className="glass-panel p-10 rounded-[2rem] border border-white/10 bg-[#141415]/90 backdrop-blur-2xl relative shadow-2xl flex flex-col items-center text-center">
                    <div className="w-20 h-20 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-3xl flex items-center justify-center mb-6 border border-white/10 shadow-inner">
                      <Download className="w-10 h-10 text-blue-400" />
                    </div>
                    
                    <h2 className="text-4xl font-bold text-white tracking-tight mb-3">
                      Unlock <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 capitalize">{activeView.replace('-', ' ')}</span> Module
                    </h2>
                    
                    <p className="text-gray-400 text-lg mb-8 max-w-lg">
                      Upload your custom dataset to fully activate this module and view your personalized analytics.
                    </p>

                    <div className="w-full bg-black/40 p-6 rounded-3xl border border-white/5">
                      <div className="text-left">
                        <label className="text-sm font-semibold text-gray-300 mb-2 flex items-center gap-2">
                          <Download className="w-4 h-4" /> Upload Custom Dataset (CSV/JSON)
                        </label>
                        <div className="relative">
                          <input 
                            type="file" 
                            accept=".csv,.json"
                            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                            className="w-full bg-[#1c1c1e] border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-blue-500/50 transition-colors file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-500/10 file:text-blue-400 hover:file:bg-blue-500/20 cursor-pointer"
                          />
                        </div>
                      </div>
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleUpload}
                      disabled={!selectedFile || isUploading}
                      className={clsx(
                        "mt-8 w-full font-bold py-4 px-8 rounded-2xl transition-all flex items-center justify-center gap-3 text-lg",
                        (!selectedFile || isUploading) 
                          ? "bg-[#2c2c2e] text-gray-500 cursor-not-allowed border border-white/5"
                          : "bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.3)]"
                      )}
                    >
                      {isUploading ? (
                        <><Loader2 className="w-5 h-5 animate-spin" /> Ingesting Dataset...</>
                      ) : (
                        "Upload & Activate"
                      )}
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </div>

        <AnimatePresence>
          {isExportingPDF && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }} 
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm"
            >
              <div className="glass-panel p-10 rounded-3xl border border-blue-500/30 flex flex-col items-center max-w-sm w-full text-center">
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-6" />
                <h3 className="text-xl font-bold text-white mb-2">Generating Report</h3>
                <p className="text-gray-400 text-sm h-6">
                  {exportStep === 1 && "Compiling Global Telemetry..."}
                  {exportStep === 2 && "Running Vector Analysis..."}
                  {exportStep === 3 && "Finalizing PDF Layout..."}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>
    </div>
  );
}

// Utility
function round(num: number) {
  return Math.round(num * 10) / 10;
}

function MetricCard({ title, value, trend, status, icon: Icon }: any) {
  const isDanger = status === 'danger';
  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      className="glass-panel glass-panel-hover flex cursor-pointer flex-col justify-between rounded-3xl border border-white/5 bg-[#1c1c1e]/60 p-5"
    >
      <div className="flex justify-between items-start mb-4">
        <div className="w-10 h-10 rounded-xl bg-[#2c2c2e] flex items-center justify-center shadow-inner border border-white/5">
          <Icon className="w-5 h-5 text-gray-300" />
        </div>
        <span className={clsx(
          "text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-wider",
          isDanger ? "bg-red-500/10 text-red-400" : "bg-orange-500/10 text-orange-400"
        )}>
          {trend}
        </span>
      </div>
      <div>
        <h4 className="text-gray-400 text-xs font-semibold mb-1 uppercase tracking-wide">{title}</h4>
        <div className="text-2xl font-bold tracking-tight text-white">
          {value}
        </div>
      </div>
    </motion.div>
  );
}
