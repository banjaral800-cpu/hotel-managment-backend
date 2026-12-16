import { useState } from "react";
import { Button, IconButton, TextField } from "@mui/material";
import {
  Hotel, Facebook, Instagram, LanguageOutlined, LinkedIn, SendOutlined, YouTube,
} from "@mui/icons-material";
import "./Footer.scss";

const columns = [
  { title: "Company", links: ["About RoomsInDelhi", "Hotelier Onboarding", "Careers", "Safety Standards", "Couple Friendly Policy"] },
  { title: "Delhi Localities", links: ["Connaught Place", "Paharganj", "Karol Bagh", "Aerocity", "South Delhi", "Dwarka"] },
  { title: "Help & Policies", links: ["Pay at Hotel Policy", "Terms of Service", "Privacy Policy", "Free Cancellation", "Guest FAQs"] },
];

export default function Footer({
  onNavigate,
  notify,
}: {
  onNavigate: (id: string) => void;
  notify: (msg: string) => void;
}) {
  const [email, setEmail] = useState("");

  const subscribe = () => {
    if (!email.includes("@")) {
      notify("Please enter a valid email address");
      return;
    }
    setEmail("");
    notify("Subscribed — Delhi hotel discounts will be sent to your email!");
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__top">
          <div className="footer__brand">
            <button className="footer__logo" onClick={() => onNavigate("home")}>
              <span className="footer__logo-mark"><Hotel fontSize="small" /></span>
              <span className="footer__logo-text">RoomsIn<em>Delhi</em></span>
            </button>
            <p>Delhi's #1 verified room &amp; hotel booking marketplace. Stays across 24+ Delhi NCR zones with zero hidden charges.</p>
            <div className="footer__socials">
              {[Facebook, Instagram, LinkedIn, YouTube].map((Icon, i) => (
                <IconButton key={i} aria-label={`Social link ${i + 1}`} onClick={() => notify("Opening social profile…")}>
                  <Icon fontSize="small" />
                </IconButton>
              ))}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title} className="footer__col">
              <h4>{col.title}</h4>
              {col.links.map((link) => (
                <button key={link} onClick={() => notify(`${link} — RoomsInDelhi feature active`)}>{link}</button>
              ))}
            </div>
          ))}

          <div className="footer__col footer__news">
            <h4>Delhi Travel Deals</h4>
            <p>Get weekend room price drops and boutique hotel vouchers.</p>
            <div className="footer__news-row">
              <TextField
                size="small"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && subscribe()}
                fullWidth
              />
              <Button variant="contained" onClick={subscribe} aria-label="Subscribe">
                <SendOutlined fontSize="small" />
              </Button>
            </div>
          </div>
        </div>

        <div className="footer__bottom">
          <span>© 2026 RoomsInDelhi.com · Hospitality &amp; Hotel Management Private Limited. All rights reserved.</span>
          <span className="footer__locale"><LanguageOutlined /> English (IN) · ₹ INR · New Delhi</span>
        </div>
      </div>
    </footer>
  );
}
