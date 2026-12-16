import { motion } from "motion/react";
import "./HotelLoader.scss";

interface HotelLoaderProps {
  label?: string;
  subtext?: string;
  compact?: boolean;
}

export default function HotelLoader({
  label = "Checking Available Rooms in Delhi...",
  subtext = "Inspecting room cleanliness, AC & fresh linen readiness",
  compact = false,
}: HotelLoaderProps) {
  return (
    <div className={`hotel-loader ${compact ? "hotel-loader--compact" : ""}`}>
      <div className="hotel-loader__stage">
        {/* Ambient Warm Golden Glow */}
        <div className="hotel-loader__glow" />

        {/* Concierge Bell & Key Animation */}
        <div className="hotel-loader__centerpiece">
          {/* Service Bell Ringing Animation */}
          <motion.div
            className="hotel-loader__bell"
            animate={{
              rotate: [0, -12, 12, -8, 8, -4, 4, 0],
              y: [0, -2, 0],
            }}
            transition={{
              duration: 1.4,
              repeat: Infinity,
              ease: "easeInOut",
              repeatDelay: 0.6,
            }}
          >
            <svg viewBox="0 0 80 70" width="70" height="60" fill="none">
              <defs>
                <linearGradient id="bellGold" x1="10" y1="10" x2="70" y2="60" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="40%" stopColor="#eab308" />
                  <stop offset="100%" stopColor="#a16207" />
                </linearGradient>
                <linearGradient id="bellBase" x1="0" y1="55" x2="80" y2="65" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#334155" />
                  <stop offset="100%" stopColor="#0f172a" />
                </linearGradient>
              </defs>

              {/* Bell Plunger Top */}
              <circle cx="40" cy="8" r="4" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" />
              <rect x="38" y="10" width="4" height="6" fill="#ca8a04" />

              {/* Dome of Bell */}
              <path
                d="M18 52 C 18 24, 62 24, 62 52 Z"
                fill="url(#bellGold)"
                stroke="#854d0e"
                strokeWidth="1.5"
              />

              {/* Bell Lip */}
              <ellipse cx="40" cy="52" rx="26" ry="4" fill="#fde047" stroke="#854d0e" strokeWidth="1.5" />

              {/* Solid Bell Pedestal Base */}
              <rect x="10" y="55" width="60" height="9" rx="3" fill="url(#bellBase)" />
              <rect x="6" y="63" width="68" height="4" rx="2" fill="#0f172a" />
            </svg>
          </motion.div>

          {/* 360° Rotating Golden Luxury Hotel Key */}
          <div className="hotel-loader__key-orbit">
            <div className="spinning-key">
              <svg viewBox="0 0 50 50" width="36" height="36" fill="none">
                <circle cx="16" cy="16" r="10" stroke="#f59e0b" strokeWidth="3.5" fill="#fef3c7" />
                <circle cx="16" cy="16" r="4.5" fill="#d97706" />
                <rect x="23" y="14" width="22" height="4" rx="1.5" fill="#f59e0b" />
                <rect x="36" y="18" width="3.5" height="6" rx="1" fill="#f59e0b" />
                <rect x="42" y="18" width="3.5" height="7.5" rx="1" fill="#f59e0b" />
              </svg>
            </div>
          </div>
        </div>

        {/* Sound Waves & Sparkles */}
        <div className="hotel-loader__waves">
          <span className="wave-ring wave-ring--1" />
          <span className="wave-ring wave-ring--2" />
        </div>
      </div>

      {label && <h4 className="hotel-loader__label">{label}</h4>}
      {subtext && <p className="hotel-loader__subtext">{subtext}</p>}
    </div>
  );
}
