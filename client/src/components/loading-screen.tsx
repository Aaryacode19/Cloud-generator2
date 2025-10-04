import { useEffect, useState } from "react";

interface LoadingScreenProps {
  onComplete: () => void;
}

export function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    const duration = 2000;
    const interval = 30;
    const steps = duration / interval;
    const increment = 100 / steps;

    const timer = setInterval(() => {
      setProgress((prev) => {
        const newProgress = prev + increment;
        if (newProgress >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            setFadeOut(true);
            setTimeout(onComplete, 600);
          }, 200);
          return 100;
        }
        return newProgress;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div 
      className={`fixed inset-0 z-50 flex items-center justify-center bg-soft-gradient overflow-hidden transition-opacity duration-600 ${fadeOut ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* Soft ambient orbs */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-rose-200/30 rounded-full blur-3xl breathe" style={{ animationDelay: '0s' }} />
        <div className="absolute bottom-1/3 right-1/4 w-80 h-80 bg-amber-100/25 rounded-full blur-3xl breathe" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 right-1/3 w-72 h-72 bg-pink-100/20 rounded-full blur-3xl breathe" style={{ animationDelay: '2s' }} />
      </div>

      {/* Main loading content */}
      <div className="relative z-10 text-center px-6">
        {/* Elegant title */}
        <div className="mb-12 fade-in">
          <h1 className="text-5xl md:text-7xl font-serif font-light text-mocha soft-glow mb-3 tracking-wide">
            Scripture
          </h1>
          <p className="text-lg md:text-xl font-light text-warm-gray tracking-widest uppercase">
            Analyzer
          </p>
        </div>

        {/* Minimal progress indicator */}
        <div className="mb-8 flex justify-center fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="relative">
            <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 80 80">
              {/* Background circle */}
              <circle
                cx="40"
                cy="40"
                r="35"
                stroke="rgba(216, 180, 160, 0.2)"
                strokeWidth="2"
                fill="none"
              />
              {/* Progress circle */}
              <circle
                cx="40"
                cy="40"
                r="35"
                stroke="url(#gradient)"
                strokeWidth="2"
                fill="none"
                strokeDasharray={`${2 * Math.PI * 35}`}
                strokeDashoffset={`${2 * Math.PI * 35 * (1 - progress / 100)}`}
                strokeLinecap="round"
                className="transition-all duration-300 ease-out"
              />
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="hsl(15, 35%, 65%)" />
                  <stop offset="100%" stopColor="hsl(12, 40%, 75%)" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-light text-warm-gray">
                {Math.floor(progress)}%
              </span>
            </div>
          </div>
        </div>

        {/* Loading text */}
        <p className="text-sm font-light text-warm-gray tracking-wider uppercase fade-in" style={{ animationDelay: '0.4s' }}>
          Preparing your experience
        </p>

        {/* Decorative dots */}
        <div className="mt-6 flex justify-center gap-2 fade-in" style={{ animationDelay: '0.6s' }}>
          <div className="w-1.5 h-1.5 bg-rose rounded-full breathe" style={{ animationDelay: '0s' }} />
          <div className="w-1.5 h-1.5 bg-rose rounded-full breathe" style={{ animationDelay: '0.3s' }} />
          <div className="w-1.5 h-1.5 bg-rose rounded-full breathe" style={{ animationDelay: '0.6s' }} />
        </div>
      </div>
    </div>
  );
}
