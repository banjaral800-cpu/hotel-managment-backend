import { Button, FormControl, MenuItem, Select } from "@mui/material";
import { ArrowForward, LocationOnOutlined, Star, CheckCircle, FreeBreakfastOutlined } from "@mui/icons-material";
import { motion } from "motion/react";
import "./Hero.scss";

const heroHotelImage =
  "https://images.pexels.com/photos/14025024/pexels-photo-14025024.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=900&w=1300";

export default function Hero({
  city,
  setCity,
  availableLocations,
  pickup,
  setPickup,
  dropoff,
  setDropoff,
  delivery,
  setDelivery,
  onSearch,
}: {
  city: string;
  setCity: (v: string) => void;
  availableLocations: Array<{ id?: string | number; name: string }>;
  pickup: string;
  setPickup: (v: string) => void;
  dropoff: string;
  setDropoff: (v: string) => void;
  delivery: boolean;
  setDelivery: (v: boolean) => void;
  onSearch: () => void;
}) {
  return (
    <section id="home" className="hero">
      <div className="hero__glow hero__glow--a" />
      <div className="hero__glow hero__glow--b" />

      <div className="hero__inner container">
        <motion.div
          className="hero__card"
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
        >
          <div className="hero__field hero__field--city">
            <label>Delhi Locality / Area</label>
            <div className="hero__field-control">
              <LocationOnOutlined className="hero__field-icon" />
              <FormControl fullWidth>
                <Select variant="standard" disableUnderline value={city} onChange={(e) => setCity(e.target.value)}>
                  {availableLocations.map((location) => <MenuItem key={location.id ?? location.name} value={location.name}>{location.name}</MenuItem>)}
                </Select>
              </FormControl>
            </div>
          </div>
          <div className="hero__field">
            <label>Check-in Date &amp; Time</label>
            <input type="datetime-local" value={pickup} onChange={(e) => setPickup(e.target.value)} />
          </div>
          <div className="hero__field">
            <label>Check-out Date &amp; Time</label>
            <input type="datetime-local" value={dropoff} onChange={(e) => setDropoff(e.target.value)} />
          </div>
          <Button
            variant="contained"
            size="large"
            className="hero__search"
            endIcon={<ArrowForward />}
            onClick={onSearch}
          >
            Search Rooms
          </Button>
        </motion.div>

        <motion.div
          className="hero__content"
          initial={{ opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: "easeOut" }}
        >
          <span className="hero__badge"><Star /> Delhi's #1 Hotel &amp; Room Booking Platform</span>
          <h1>
            Best Rooms in Delhi.
            <br />
            Budget to <em>Luxury Stays</em>.
          </h1>
          <p className="hero__sub">
            Verified hotels, guest houses &amp; boutique suites across Connaught Place, Paharganj, Karol Bagh,
            Aerocity and South Delhi. 100% Couple Friendly · Local ID Accepted.
          </p>

          <div className="hero__extras">
            <button
              className={`hero__delivery ${delivery ? "is-active" : ""}`}
              onClick={() => setDelivery(!delivery)}
            >
              <span className="hero__delivery-dot" />
              Couple Friendly · Accepts Local ID
            </button>
            <span className="hero__trust">2,500+ Verified Delhi Rooms · Pay at Hotel or Online</span>
          </div>
        </motion.div>

        <motion.div
          className="hero__visual"
          initial={{ opacity: 0, scale: 0.94, x: 40 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.85, delay: 0.15, ease: "easeOut" }}
        >
          <img src={heroHotelImage} alt="Luxury modern hotel bedroom in Delhi" />

          <motion.div
            className="hero__float hero__float--kms"
            animate={{ y: [0, -12, 0] }}
            transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="hero__float-icon"><CheckCircle /></span>
            <div><strong>Couple Friendly</strong><small>Local IDs welcomed</small></div>
          </motion.div>

          <motion.div
            className="hero__float hero__float--fuel"
            animate={{ y: [0, 12, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="hero__float-icon"><FreeBreakfastOutlined /></span>
            <div><strong>Free Breakfast &amp; Wi-Fi</strong><small>Included on every stay</small></div>
          </motion.div>

          <motion.div
            className="hero__float hero__float--rating"
            animate={{ y: [0, -9, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
          >
            <span className="rating-pill"><Star /> 4.9</span>
            <small>180K+ Delhi Stays Rated</small>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
