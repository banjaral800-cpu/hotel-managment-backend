import { motion } from "motion/react";
import { Button, Typography } from "@mui/material";
import { ArrowOutward } from "@mui/icons-material";
import type { City } from "../../types";
import "./Cities.scss";

export default function Cities({
  value,
  onPick,
  cities,
  onAddData,
}: {
  value: string;
  onPick: (city: string) => void;
  cities: City[];
  onAddData: () => void;
}) {
  const citiesList = cities;

  return (
    <section id="cities" className="cities section section--surface">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <span className="eyebrow">Top Hotel Hubs in Delhi</span>
            <Typography variant="h2" component="h2">Popular Delhi Localities</Typography>
            <p>Tap a locality to browse verified budget, luxury, and couple friendly hotels nearby.</p>
            <Button variant="outlined" onClick={onAddData}>
              Add a city or locality
            </Button>
          </div>
        </motion.div>

        <div className="cities__grid">
          {citiesList.map((city, i) => (
                <motion.button
                  key={city.name}
                  className={`cities__tile ${value === city.name ? "is-active" : ""}`}
                  onClick={() => onPick(city.name)}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ delay: i * 0.06, duration: 0.5 }}
                  whileHover={{ y: -5 }}
                >
                  <img
                    src={
                      city.image ||
                      "https://images.pexels.com/photos/14011664/pexels-photo-14011664.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=760"
                    }
                    alt={city.name}
                    loading="lazy"
                  />
                  <span className="cities__shade" />
                  <span className="cities__label">
                    <strong>{city.name}</strong>
                    <small>{city.cars || city.hotels || "Verified Hotels"}</small>
                  </span>
                  <span className="cities__go"><ArrowOutward /></span>
                </motion.button>
              ))}
        </div>
      </div>
    </section>
  );
}
