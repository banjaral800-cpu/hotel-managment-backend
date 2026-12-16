import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { IconButton } from "@mui/material";
import { Close, FlashOn } from "@mui/icons-material";
import "./Topbar.scss";

export default function Topbar({ notify }: { notify: (msg: string) => void }) {
  const [visible, setVisible] = useState(true);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="topbar"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="topbar__inner container">
            <span className="topbar__flash"><FlashOn fontSize="small" /></span>
            <p>
              Rooms in Delhi Special: Use code <strong>DELHI300</strong> — flat ₹300 off on couples &amp; family bookings
            </p>
            <button className="topbar__cta" onClick={() => notify("Code DELHI300 copied for your Delhi stay!")}>
              Claim now
            </button>
            <IconButton size="small" className="topbar__close" onClick={() => setVisible(false)} aria-label="Dismiss offer">
              <Close fontSize="small" />
            </IconButton>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
