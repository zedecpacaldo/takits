"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface CountdownCardsProps {
  targetDate: number | null;
}

interface TimeUnit {
  value: number;
  label: string;
}

function CountdownCard({ value, label, index }: TimeUnit & { index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, rotateY: -15 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ 
        duration: 0.6, 
        delay: index * 0.1,
        type: "spring",
        stiffness: 100 
      }}
      className="group relative"
    >
      <div 
        className={cn(
          "relative aspect-square rounded-2xl overflow-hidden",
          "bg-gradient-to-br from-romantic-cream via-romantic-surface to-romantic-blush/30",
          "border border-romantic-blush/40 shadow-lg",
          "transition-all duration-300 ease-out",
          "hover:shadow-xl hover:scale-105 hover:border-romantic-gold/50"
        )}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-romantic-gold/5 via-transparent to-romantic-blush/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        
        <div className="relative h-full flex flex-col items-center justify-center p-2">
          <motion.span 
            key={value}
            initial={{ scale: 1.2, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="font-display text-3xl sm:text-4xl md:text-5xl text-romantic-ink font-semibold"
          >
            {value.toString().padStart(2, "0")}
          </motion.span>
          <span className="text-[12px] sm:text-base text-romantic-ink/75 uppercase tracking-wider mt-1">
            {label}
          </span>
        </div>
        
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-romantic-blush via-romantic-gold to-romantic-blush opacity-60" />
      </div>
    </motion.div>
  );
}

export function CountdownCards({ targetDate }: CountdownCardsProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!targetDate) return;

    const calculateTimeLeft = () => {
      const difference = targetDate - Date.now();
      if (difference <= 0) return null;
      return {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / (1000 * 60)) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      };
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => setTimeLeft(calculateTimeLeft()), 1000);
    return () => clearInterval(timer);
  }, [targetDate]);

  if (!mounted) {
    return (
      <div className="grid grid-cols-4 gap-2 sm:gap-4 md:gap-6 w-full max-w-xs sm:max-w-sm md:max-w-lg mx-auto py-8 cursor-default select-none">
        {["Days", "Hours", "Minutes", "Seconds"].map((label) => (
          <div 
            key={label}
            className="aspect-square rounded-2xl bg-romantic-cream/50 border border-romantic-blush/20 animate-pulse flex flex-col items-center justify-center"
          >
            <span className="font-display text-3xl sm:text-4xl md:text-5xl text-romantic-ink/30">--</span>
            <span className="text-[12px] sm:text-base text-romantic-ink/40 uppercase tracking-wider mt-1">{label}</span>
          </div>
        ))}
      </div>
    );
  }

  if (!targetDate) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-8"
      >
        <p className="text-xl text-romantic-ink/75 italic font-display">Date to be announced</p>
      </motion.div>
    );
  }

  if (!timeLeft) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-8"
      >
        <p className="text-3xl sm:text-3xl font-display text-romantic-gold">
          The big day is here!
        </p>
      </motion.div>
    );
  }

  const units: TimeUnit[] = [
    { value: timeLeft.days, label: "Days" },
    { value: timeLeft.hours, label: "Hours" },
    { value: timeLeft.minutes, label: "Minutes" },
    { value: timeLeft.seconds, label: "Seconds" },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-4 md:gap-6 w-full max-w-xs sm:max-w-sm md:max-w-lg mx-auto py-4 cursor-default select-none">
      {units.map((unit, index) => (
        <CountdownCard key={unit.label} {...unit} index={index} />
      ))}
    </div>
  );
}
