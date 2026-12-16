import { motion } from "motion/react";
import { IconButton, Typography } from "@mui/material";
import { ContentCopy, LocalOfferOutlined } from "@mui/icons-material";
import "./Offers.scss";

const offers = [
  {
    title: "First stay in Delhi? Flat ₹300 off",
    sub: "On any room or hotel booking above ₹1,200",
    code: "DELHI300",
    tone: "green",
  },
  {
    title: "Couple & Weekend Stays · 20% off",
    sub: "Deluxe AC rooms & suites in CP, Aerocity & South Delhi",
    code: "COUPLE20",
    tone: "amber",
  },
  {
    title: "Long stays · Save 15% off",
    sub: "Bookings for 3 nights or more across all properties",
    code: "LONGSTAY15",
    tone: "ink",
  },
];

export default function Offers({ notify }: { notify: (msg: string) => void }) {
  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Coupon code ${code} copied! Apply at checkout.`);
    } catch {
      notify(`Use code ${code} at checkout`);
    }
  };

  return (
    <section id="offers" className="offers">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <span className="eyebrow">Hotel Deals &amp; Discounts</span>
            <Typography variant="h2" component="h2">Exclusive Delhi Hotel Offers</Typography>
            <p>Hand-picked discounts on verified rooms, suites, and guest houses. Tap to copy coupon code.</p>
          </div>
        </motion.div>

        <div className="offers__row">
          {offers.map((o, i) => (
            <motion.article
              key={o.code}
              className={`offers__card offers__card--${o.tone}`}
              initial={{ opacity: 0, y: 34 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ delay: i * 0.1, duration: 0.55 }}
              whileHover={{ y: -8 }}
            >
              <LocalOfferOutlined className="offers__card-watermark" />
              <h3>{o.title}</h3>
              <p>{o.sub}</p>
              <div className="offers__coupon">
                <code>{o.code}</code>
                <IconButton size="small" aria-label={`Copy code ${o.code}`} onClick={() => copy(o.code)}>
                  <ContentCopy fontSize="small" />
                </IconButton>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
