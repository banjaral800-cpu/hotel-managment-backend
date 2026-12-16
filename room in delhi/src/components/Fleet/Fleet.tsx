import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Button, Chip, FormControl, MenuItem, Select, Typography } from "@mui/material";
import {
  ArrowForward,
  KingBedOutlined,
  Wifi,
  BathtubOutlined,
  LocationOnOutlined,
  Star,
  EventAvailable,
  ChevronLeft,
  ChevronRight,
  ThreeSixty,
  CheckCircle,
} from "@mui/icons-material";
import { hotelApi } from "../../api/hotelApi";
import type { Room } from "../../types";
import HotelLoader from "../HotelLoader/HotelLoader";
import "./Fleet.scss";

const SIDES_CONFIG = [
  { key: "bed" as const, label: "Bed", deg: "0°", desc: "Plush King/Queen Bed Setup" },
  { key: "bathroom" as const, label: "Bath", deg: "90°", desc: "Clean Marble Shower & Geyser" },
  { key: "view" as const, label: "View", deg: "180°", desc: "Balcony / City Skyline View" },
  { key: "interior" as const, label: "Lounge", deg: "270°", desc: "Interior & Workspace" },
];

function getRoomSidesList(room: Room): string[] {
  if (room.sides) {
    return [
      room.sides.bed || room.sides.front || room.image,
      room.sides.bathroom || room.sides.side || room.image,
      room.sides.view || room.sides.rear || room.image,
      room.sides.interior || room.image,
    ];
  }
  return [
    room.image,
    "https://images.pexels.com/photos/8082195/pexels-photo-8082195.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
    "https://images.pexels.com/photos/33803739/pexels-photo-33803739.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
    "https://images.pexels.com/photos/8135527/pexels-photo-8135527.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
  ];
}

/** 4-Sides 3D Rotating Picture Widget for Room Card */
export function RoomCardRotator({ room }: { room: Room }) {
  const [currentSide, setCurrentSide] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isSpinning, setIsSpinning] = useState(false);
  const sideImages = getRoomSidesList(room);

  const rotateNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDirection(1);
    setCurrentSide((prev) => (prev + 1) % 4);
  };

  const rotatePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setDirection(-1);
    setCurrentSide((prev) => (prev - 1 + 4) % 4);
  };

  const goToSide = (index: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setDirection(index >= currentSide ? 1 : -1);
    setCurrentSide(index);
  };

  const toggleSpin = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSpinning((prev) => !prev);
  };

  useEffect(() => {
    if (!isSpinning) return;
    const timer = setInterval(() => {
      setDirection(1);
      setCurrentSide((prev) => (prev + 1) % 4);
    }, 1800);
    return () => clearInterval(timer);
  }, [isSpinning]);

  return (
    <div className="car-card__media">
      {/* 3D Perspective Stage */}
      <div className="car-rotator-stage">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.img
            key={currentSide}
            src={sideImages[currentSide]}
            alt={`${room.name} - ${SIDES_CONFIG[currentSide].label} angle`}
            custom={direction}
            initial={{ rotateY: direction * 45, opacity: 0.5, scale: 0.95 }}
            animate={{ rotateY: 0, opacity: 1, scale: 1 }}
            exit={{ rotateY: -direction * 45, opacity: 0.5, scale: 0.95 }}
            transition={{ duration: 0.32, ease: "easeOut" }}
            loading="lazy"
            className="car-rotator-img"
          />
        </AnimatePresence>
      </div>

      {/* Tags and Ratings on Top */}
      <Chip label={room.tag || "Couple Friendly"} size="small" className="car-card__tag" />
      <span className="car-card__rating rating-pill">
        <Star />{room.rating.toFixed(1)}
      </span>

      {/* 360 Rotate Badge with Auto-Spin Button */}
      <div className="car-rotator-top-badge">
        <button
          type="button"
          className={`rotator-spin-toggle ${isSpinning ? "is-spinning" : ""}`}
          onClick={toggleSpin}
          title="Auto 360° Rotate"
        >
          <ThreeSixty fontSize="inherit" className={isSpinning ? "icon-spin" : ""} />
          <span>{isSpinning ? "Spinning" : "360° View"}</span>
        </button>
        <span className="rotator-angle-text">
          {SIDES_CONFIG[currentSide].label} ({SIDES_CONFIG[currentSide].deg})
        </span>
      </div>

      {/* Previous / Next Side Arrow Buttons */}
      <button
        type="button"
        className="rotator-nav-btn rotator-nav-btn--left"
        onClick={rotatePrev}
        aria-label="Rotate to previous side"
        title="Previous side"
      >
        <ChevronLeft fontSize="small" />
      </button>

      <button
        type="button"
        className="rotator-nav-btn rotator-nav-btn--right"
        onClick={rotateNext}
        aria-label="Rotate to next side"
        title="Next side"
      >
        <ChevronRight fontSize="small" />
      </button>

      {/* Four Sides Bottom Segment Pills */}
      <div className="car-rotator-pills">
        {SIDES_CONFIG.map((s, idx) => (
          <button
            key={s.key}
            type="button"
            className={`rotator-side-pill ${currentSide === idx ? "is-active" : ""}`}
            onClick={(e) => goToSide(idx, e)}
            title={s.desc}
          >
            <span className="pill-deg">{s.deg}</span>
            <span className="pill-name">{s.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// Re-export alias
export const CarCardRotator = RoomCardRotator;

const roomCategories = ["All", "Deluxe AC", "Executive Suite", "Budget Room", "Presidential King", "Family Suite"];

export default function Fleet({
  city,
  cars: propRooms,
  onCheckAvailability,
  onBook,
  notify,
}: {
  city: string;
  cars?: Room[];
  onCheckAvailability: (room: Room) => void;
  onBook: (room: Room) => void;
  notify: (msg: string) => void;
}) {
  const [localRooms, setLocalRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [category, setCategory] = useState("All");
  const [bedType, setBedType] = useState("Any Bed");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!propRooms || propRooms.length === 0) {
      setIsLoading(true);
      hotelApi
        .getRooms({ city })
        .then((roomsList: Room[]) => {
          if (roomsList && roomsList.length > 0) {
            setLocalRooms(roomsList);
          }
        })
        .catch(() => notify("Showing available rooms in Delhi"))
        .finally(() => setIsLoading(false));
    }
  }, [propRooms, city, notify]);

  const rooms = propRooms && propRooms.length > 0 ? propRooms : localRooms;

  const list = useMemo(() => {
    const filtered = rooms.filter(
      (r) =>
        (category === "All" || r.category === category || r.segment === category) &&
        (bedType === "Any Bed" || r.bedType === bedType || r.transmission === bedType),
    );
    const visible = showAll ? filtered : filtered.slice(0, 6);
    return { visible, total: filtered.length };
  }, [rooms, category, bedType, showAll]);

  return (
    <section id="cars" className="fleet section section--surface">
      <div className="container">
        <motion.div
          className="section-head"
          initial={{ opacity: 0, y: 26 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <span className="eyebrow">Verified Delhi Stays</span>
            <Typography variant="h2" component="h2">Rooms &amp; Hotels in {city}</Typography>
            <p>100% verified rooms, sanitized with fresh linens, AC &amp; hot water geyser. Couple friendly with local ID accepted.</p>
          </div>
          <div className="fleet__trans">
            <FormControl size="small" variant="outlined">
              <Select value={bedType} onChange={(e) => setBedType(e.target.value)} className="fleet__trans-select">
                {["Any Bed", "King Bed", "Queen Bed", "Twin Beds"].map((t) => (
                  <MenuItem key={t} value={t}>{t}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </div>
        </motion.div>

        <motion.div
          className="fleet__filters"
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
        >
          {roomCategories.map((s) => (
            <button
              key={s}
              className={`fleet__chip ${category === s ? "is-active" : ""}`}
              onClick={() => setCategory(s)}
            >
              {s === "All" ? "All Rooms & Suites" : s}
            </button>
          ))}
        </motion.div>

        {isLoading ? (
          <div className="fleet__loader-container">
            <HotelLoader
              label={`Finding Clean & Verified Rooms in ${city}...`}
              subtext="Checking live availability, sanitization audits & couple friendly verification"
            />
          </div>
        ) : (
          <div className="fleet__grid">
            <AnimatePresence mode="popLayout">
              {list.visible.map((room, index) => (
                <motion.article
                  layout
                  key={room.id || room.name}
                  className="car-card"
                  initial={{ opacity: 0, y: 28 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ delay: index * 0.05, duration: 0.45 }}
                  whileHover={{ y: -7 }}
                >
                  <RoomCardRotator room={room} />

                  <div className="car-card__body">
                    <div className="car-card__title">
                      {room.isDemo && (
                        <Chip
                          label="Demo booking"
                          size="small"
                          color="warning"
                          variant="outlined"
                          sx={{ mb: 1 }}
                        />
                      )}
                      <h3>{room.name}</h3>
                      <small>
                        <LocationOnOutlined fontSize="inherit" /> {room.hotelName || "Hotel In Delhi"} · {room.locality || city}
                      </small>
                    </div>

                    <div className="car-card__meta">
                      <span><KingBedOutlined />{room.bedType || room.transmission || "King Bed"}</span>
                      <span><BathtubOutlined />Geyser &amp; Bath</span>
                      <span><Wifi />Free Wi-Fi</span>
                    </div>

                    <div className="car-card__delivery">
                      <CheckCircle fontSize="inherit" /> Couple Friendly · Accepts Local ID
                    </div>

                    <div className="car-card__price">
                      <p>
                        <strong>₹{room.priceNight || room.priceHr * 10}</strong>
                        <small>/night</small>
                        {room.wasPrice && <s>₹{room.wasPrice}</s>}
                      </p>
                      {!room.catalogOnly && (
                        <div className="car-card__cta-group">
                          <Button
                            variant="outlined"
                            size="small"
                            className="car-card__avail-btn"
                            startIcon={<EventAvailable fontSize="inherit" />}
                            onClick={() => onCheckAvailability(room)}
                          >
                            Check Availability
                          </Button>
                          <Button
                            variant="contained"
                            size="small"
                            className="car-card__book-btn"
                            onClick={() => onBook(room)}
                          >
                            Book now
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.article>
              ))}
            </AnimatePresence>
          </div>
        )}

        {!isLoading && list.visible.length === 0 && (
          <p className="fleet__empty">No rooms match these filters in {city} — try clearing one filter.</p>
        )}

        {list.total > 6 && (
          <div className="fleet__more">
            <Button variant="outlined" endIcon={<ArrowForward />} onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer rooms" : `View all ${list.total} rooms in ${city}`}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
