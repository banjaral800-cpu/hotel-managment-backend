import { motion } from "motion/react";
import { Typography } from "@mui/material";
import {
  ShieldOutlined, CurrencyRupee, BathtubOutlined, WifiOutlined,
  SavingsOutlined, SupportAgentOutlined,
} from "@mui/icons-material";
import "./Benefits.scss";

const benefits = [
  { icon: ShieldOutlined, title: "100% Couple Friendly", text: "Unmarried couples and local Delhi NCR government IDs welcomed with complete privacy." },
  { icon: BathtubOutlined, title: "Sanitized & Hot Water", text: "Fresh hotel-grade linens, clean attached washrooms, and 24/7 geysers in every room." },
  { icon: SavingsOutlined, title: "Pay at Hotel Option", text: "Book your room instantly with ₹0 upfront payment and pay upon arrival at reception." },
  { icon: WifiOutlined, title: "Free 100 Mbps Wi-Fi", text: "High-speed Wi-Fi and Smart LED TVs for remote work, streaming, and entertainment." },
  { icon: SupportAgentOutlined, title: "24×7 Concierge Help", text: "Late night check-in or early morning taxi? Our front desk support is active round the clock." },
  { icon: CurrencyRupee, title: "Transparent Tariff", text: "What you see is what you pay. Inclusive of all hotel taxes with zero hidden checkout fees." },
];

export default function Benefits() {
  return (
    <section id="why" className="benefits section section--surface">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <span className="eyebrow">Why RoomsInDelhi</span>
            <Typography variant="h2" component="h2">Delhi Stays, Without the Fine Print</Typography>
            <p>Everything that makes hotel booking stressful, we quietly took care of.</p>
          </div>
          <div className="benefits__score">
            <strong>4.9</strong>
            <span>average rating across<br />180K+ Delhi guests</span>
          </div>
        </motion.div>

        <div className="benefits__grid">
          {benefits.map((b, i) => {
            const Icon = b.icon;
            return (
              <motion.div
                key={b.title}
                className="benefits__card"
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ delay: i * 0.07, duration: 0.5 }}
                whileHover={{ y: -6 }}
              >
                <span className="benefits__icon"><Icon /></span>
                <h3>{b.title}</h3>
                <p>{b.text}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
