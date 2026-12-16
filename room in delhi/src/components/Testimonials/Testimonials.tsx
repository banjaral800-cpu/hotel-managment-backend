import { motion } from "motion/react";
import { Typography } from "@mui/material";
import { FormatQuote, Star } from "@mui/icons-material";
import "./Testimonials.scss";

const stories = [
  {
    initials: "AR",
    tone: "a",
    name: "Ananya & Rohan",
    route: "Mumbai → Connaught Place · Hotel Grand Heritage",
    text: "We booked the Luxury King Suite in CP. Room was pristine, check-in was smooth with local ID, and the 360° photo preview on the site was 100% accurate. Wonderful stay!",
  },
  {
    initials: "AS",
    tone: "b",
    name: "Amit Singhania",
    route: "Bengaluru → Aerocity · Transit Stay Suite",
    text: "Had a 12-hour layover at Delhi IGI Airport. Booked an hourly stay via RoomsInDelhi. Free airport shuttle picked me up in 10 mins. Clean shower and quiet sleep. Highly recommended.",
  },
  {
    initials: "PS",
    tone: "c",
    name: "Priya & Sameer",
    route: "Noida → South Delhi GK · Luxury Jacuzzi Suite",
    text: "Weekend staycation in GK. Extremely couple friendly, staff was courteous, and the Razorpay checkout was instant. Will definitely book again!",
  },
];

const stars = Array.from({ length: 5 });

export default function Testimonials() {
  return (
    <section className="stories section">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <span className="eyebrow">Guest Experiences</span>
            <Typography variant="h2" component="h2">Real Reviews from Delhi Travellers</Typography>
            <p>Couples, business executives, and transit travellers loving their stays in Delhi NCR.</p>
          </div>
        </motion.div>

        <div className="stories__grid">
          {stories.map((story, i) => (
            <motion.figure
              key={story.name}
              className="stories__card"
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ delay: i * 0.1, duration: 0.55 }}
              whileHover={{ y: -7 }}
            >
              <FormatQuote className="stories__quote-icon" />
              <div className="stories__stars">
                {stars.map((_, s) => <Star key={s} />)}
              </div>
              <blockquote>{story.text}</blockquote>
              <figcaption>
                <span className={`stories__avatar stories__avatar--${story.tone}`}>{story.initials}</span>
                <span>
                  <strong>{story.name}</strong>
                  <small>{story.route}</small>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
