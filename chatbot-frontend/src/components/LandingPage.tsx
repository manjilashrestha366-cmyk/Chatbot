import React from 'react';
import { SplineScene } from "./ui/splite";
import { Card } from "./ui/card";
import { Spotlight } from "./ui/spotlight";
import { ArrowRight, MessageSquareCode } from "lucide-react";

interface LandingPageProps {
  onStartChat: () => void;
}

export default function LandingPage({ onStartChat }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <Card className="w-full max-w-6xl h-[600px] bg-black/[0.96] border-purple-500/20 relative overflow-hidden shadow-2xl shadow-purple-500/10">
        <Spotlight
          className="-top-40 left-0 md:left-60 md:-top-20"
          fill="white"
        />
        
        <div className="flex flex-col md:flex-row h-full">
          {/* Left content */}
          <div className="flex-1 p-8 md:p-12 relative z-10 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 bg-purple-500/10 rounded-xl border border-purple-500/20">
                <MessageSquareCode className="w-8 h-8 text-purple-400" />
              </div>
              <h2 className="text-xl font-bold text-white tracking-widest uppercase">Chatbot</h2>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-b from-neutral-50 to-neutral-400 leading-tight">
              Interactive Document <br /> Intelligence
            </h1>
            <p className="mt-6 text-neutral-300 max-w-lg text-lg">
              Bring your documents to life. Upload your files and instantly get summaries, analysis, and answers using cutting-edge AI.
            </p>
            
            <div className="mt-10">
              <button 
                onClick={onStartChat}
                className="group relative inline-flex items-center justify-center gap-3 px-8 py-4 bg-white text-black font-semibold rounded-full overflow-hidden transition-transform hover:scale-105 active:scale-95"
              >
                <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-purple-400 via-blue-500 to-purple-400 opacity-0 group-hover:opacity-10 transition-opacity" />
                <span className="relative text-lg">Get Started</span>
                <ArrowRight className="relative w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>

          {/* Right content */}
          <div className="flex-1 relative hidden md:block min-h-[300px]">
            <div className="absolute inset-0 bg-gradient-to-r from-black/[0.96] via-transparent to-transparent z-10 pointer-events-none" />
            <SplineScene 
              scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
              className="w-full h-full scale-[1.2] ml-10"
            />
          </div>
        </div>
      </Card>
    </div>
  )
}
