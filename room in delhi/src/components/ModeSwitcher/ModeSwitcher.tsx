import { Hotel, Storefront, AdminPanelSettings } from "@mui/icons-material";
import { motion } from "motion/react";
import "./ModeSwitcher.scss";

export type AppViewMode = "customer" | "vendor" | "admin";

interface ModeSwitcherProps {
  currentMode: AppViewMode;
  onChangeMode: (mode: AppViewMode) => void;
  bookingCount?: number;
}

export default function ModeSwitcher({ currentMode, onChangeMode, bookingCount }: ModeSwitcherProps) {
  return (
    <motion.aside
      className="mode-switcher"
      aria-label="Hotel Platform Role Switcher"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.5, duration: 0.4 }}
    >
      <div className="mode-switcher__label">
        <span>MANAGEMENT VIEW:</span>
      </div>
      <div className="mode-switcher__pills">
        <button
          className={`mode-pill ${currentMode === "customer" ? "is-active" : ""}`}
          onClick={() => onChangeMode("customer")}
        >
          <Hotel fontSize="small" />
          <span>Guest Storefront</span>
        </button>

        <button
          className={`mode-pill ${currentMode === "vendor" ? "is-active" : ""}`}
          onClick={() => onChangeMode("vendor")}
        >
          <Storefront fontSize="small" />
          <span>Hotelier / Partner</span>
        </button>

        <button
          className={`mode-pill ${currentMode === "admin" ? "is-active" : ""}`}
          onClick={() => onChangeMode("admin")}
        >
          <AdminPanelSettings fontSize="small" />
          <span>Operations Admin</span>
          {Boolean(bookingCount && bookingCount > 0) && (
            <span className="mode-pill__dot">{bookingCount}</span>
          )}
        </button>
      </div>
    </motion.aside>
  );
}
