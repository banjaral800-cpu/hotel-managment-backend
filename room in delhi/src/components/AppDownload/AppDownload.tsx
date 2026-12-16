import { motion } from "motion/react";
import { Button } from "@mui/material";
import { Android, Apple, BoltOutlined, VerifiedUserOutlined } from "@mui/icons-material";
import "./AppDownload.scss";

export default function AppDownload({ notify }: { notify: (msg: string) => void }) {
  return (
    <section className="app-dl">
      <div className="app-dl__inner container">
        <motion.div
          className="app-dl__content"
          initial={{ opacity: 0, x: -34 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65 }}
        >
          <span className="eyebrow">RoomsInDelhi App</span>
          <h2>Digital Check-In<br />Right From Your Phone</h2>
          <p>
            Browse verified Delhi hotels, order room dining, request late check-out, and access
            contactless room entry — all in one convenient mobile app.
          </p>

          <div className="app-dl__badges">
            <Button variant="contained" className="app-dl__badge" startIcon={<Apple />} onClick={() => notify("Opening the App Store…")}>
              <span><small>Download on the</small><strong>App Store</strong></span>
            </Button>
            <Button variant="contained" className="app-dl__badge" startIcon={<Android />} onClick={() => notify("Opening Google Play…")}>
              <span><small>Get it on</small><strong>Google Play</strong></span>
            </Button>
          </div>

          <div className="app-dl__points">
            <span><BoltOutlined /> Instant Digital Pass</span>
            <span><VerifiedUserOutlined /> Local ID Verification in 2 mins</span>
          </div>
        </motion.div>

        <motion.div
          className="app-dl__visual"
          initial={{ opacity: 0, y: 44 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7, delay: 0.1 }}
        >
          <div className="app-dl__phone">
            <div className="app-dl__notch" />
            <div className="app-dl__screen">
              <div className="app-dl__app-bar"><span className="app-dl__app-mark" />RoomsInDelhi</div>
              <div className="app-dl__app-search">
                <span>Near Me · Connaught Place</span>
                <strong>Book Room</strong>
              </div>
              <div className="app-dl__app-car">
                <img
                  src="https://images.pexels.com/photos/14025024/pexels-photo-14025024.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=240&w=400"
                  alt="Luxury Suite Preview"
                />
                <div><strong>Luxury King Suite</strong><small>Connaught Place · AC</small></div>
                <button onClick={() => notify("Viewing room in app preview")}>₹2,499</button>
              </div>
              <div className="app-dl__app-car">
                <img
                  src="https://images.pexels.com/photos/8135527/pexels-photo-8135527.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=240&w=400"
                  alt="Aerocity Room Preview"
                />
                <div><strong>Deluxe Balcony Room</strong><small>Aerocity · Free Drop</small></div>
                <button onClick={() => notify("Viewing room in app preview")}>₹1,799</button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
