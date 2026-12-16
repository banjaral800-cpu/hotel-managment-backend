import { motion } from "motion/react";
import { Typography } from "@mui/material";
import {
  HotelOutlined, KeyOutlined, VerifiedUserOutlined, CreditCardOutlined,
} from "@mui/icons-material";
import "./HowItWorks.scss";

const steps = [
  {
    icon: HotelOutlined,
    title: "Choose Locality & Room",
    text: "Select from 2,500+ verified rooms in CP, Karol Bagh, Paharganj, Aerocity & South Delhi.",
  },
  {
    icon: KeyOutlined,
    title: "Inspect 360° Views",
    text: "Rotate bed, bathroom & balcony views before booking. Check AC, geyser & Wi-Fi.",
  },
  {
    icon: CreditCardOutlined,
    title: "Instant Booking & Pay",
    text: "Pay securely via Razorpay (UPI / QR / Card) or choose Pay at Hotel with ₹0 advance.",
  },
  {
    icon: VerifiedUserOutlined,
    title: "Smooth Check-in",
    text: "Show digital booking voucher at front desk. Local Delhi NCR & unmarried couples welcome.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how" className="how section">
      <div className="container">
        <motion.div
          className="how__head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <span className="eyebrow">How RoomsInDelhi Works</span>
          <Typography variant="h2" component="h2">From Search to Suite in 4 Easy Steps</Typography>
          <p>No unexpected counter charges, zero booking fees, and 100% verified rooms across Delhi NCR.</p>
        </motion.div>

        <div className="how__steps">
          <div className="how__line" />
          {steps.map((step, i) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.title}
                className="how__step"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: i * 0.12, duration: 0.55 }}
              >
                <div className="how__step-icon"><Icon /><span className="how__step-num">{i + 1}</span></div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
