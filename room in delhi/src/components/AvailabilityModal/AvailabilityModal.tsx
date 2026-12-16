import { useState, useId, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  Chip,
} from "@mui/material";
import {
  Close,
  CheckCircle,
  EventAvailable,
  KingBedOutlined,
  BathtubOutlined,
  Wifi,
  LocationOnOutlined,
  Hotel,
  Star,
  VerifiedUserOutlined,
  ArrowForward,
  RotateRight,
  ChevronLeft,
  ChevronRight,
  ThreeSixty,
  AcUnitOutlined,
} from "@mui/icons-material";
import { motion, AnimatePresence } from "motion/react";
import type { Room } from "../../types";
import { hotelApi } from "../../api/hotelApi";
import HotelLoader from "../HotelLoader/HotelLoader";
import "./AvailabilityModal.scss";

const SIDES_INFO = [
  { key: "bed" as const, label: "Bed View (0°)" },
  { key: "bathroom" as const, label: "Bathroom (90°)" },
  { key: "view" as const, label: "Balcony/View (180°)" },
  { key: "interior" as const, label: "Cockpit/Lounge (270°)" },
];

interface AvailabilityModalProps {
  car: Room | null;
  city: string;
  initialPickup: string;
  initialDropoff: string;
  initialDelivery: boolean;
  onClose: () => void;
  onProceedToBook: (room: Room, details: { pickup: string; dropoff: string; delivery: boolean }) => void;
}

export default function AvailabilityModal({
  car: room,
  city,
  initialPickup,
  initialDropoff,
  initialDelivery,
  onClose,
  onProceedToBook,
}: AvailabilityModalProps) {
  const [pickup, setPickup] = useState(initialPickup);
  const [dropoff, setDropoff] = useState(initialDropoff);
  const [delivery, setDelivery] = useState(initialDelivery);
  const [isChecking, setIsChecking] = useState(false);
  const [checkPassed, setCheckPassed] = useState(false);
  const [activeSide, setActiveSide] = useState(0);
  const [sideDir, setSideDir] = useState<1 | -1>(1);
  const [isSpinning, setIsSpinning] = useState(false);

  const pickupId = useId();
  const dropoffId = useId();

  useEffect(() => {
    if (!isSpinning) return;
    const t = setInterval(() => {
      setSideDir(1);
      setActiveSide((prev) => (prev + 1) % 4);
    }, 1800);
    return () => clearInterval(t);
  }, [isSpinning]);

  if (!room) return null;

  const sidesList = room.sides
    ? [
        room.sides.bed || room.sides.front || room.image,
        room.sides.bathroom || room.sides.side || room.image,
        room.sides.view || room.sides.rear || room.image,
        room.sides.interior || room.image,
      ]
    : [
        room.image,
        "https://images.pexels.com/photos/8082195/pexels-photo-8082195.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
        "https://images.pexels.com/photos/33803739/pexels-photo-33803739.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
        "https://images.pexels.com/photos/8135527/pexels-photo-8135527.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=520&w=860",
      ];

  // Calculate duration
  const startMs = new Date(pickup).getTime();
  const endMs = new Date(dropoff).getTime();
  const rawHours = Math.round((endMs - startMs) / 36e5);
  const hours = rawHours > 0 ? rawHours : 24;
  const nights = Math.max(1, Math.round(hours / 24));
  const estimatedFare = nights * (room.priceNight || (room.priceHr ? room.priceHr * 10 : 1999));

  const handleRecheck = () => {
    setIsChecking(true);
    setCheckPassed(false);

    if (room.isDemo) {
      setIsChecking(false);
      setCheckPassed(true);
      return;
    }

    hotelApi
      .checkRoomAvailability(room.id || "room-1", { pickup, dropoff })
      .then((res: { available: boolean }) => {
        setIsChecking(false);
        setCheckPassed(res.available);
      })
      .catch(() => {
        setIsChecking(false);
        setCheckPassed(false);
      });
  };

  const handleBookClick = () => {
    if (!checkPassed || isChecking) return;

    onProceedToBook(room, {
      pickup,
      dropoff,
      delivery,
    });
  };

  return (
    <Dialog
      open={Boolean(room)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      className="availability-modal"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
      >
        <IconButton
          className="availability-modal__close"
          onClick={onClose}
          aria-label="Close availability check"
        >
          <Close fontSize="small" />
        </IconButton>

        <DialogContent className="availability-modal__content">
          {/* Header */}
          <div className="avail-head">
            <span className="avail-badge">
              <CheckCircle fontSize="inherit" /> Available for Booking in Delhi
            </span>
            <div className="avail-title-row">
              <div>
                <h2>{room.name}</h2>
                <div className="avail-meta">
                  <span>{room.hotelName || "Hotel In Delhi"}</span> ·
                  <span>{room.locality || city}</span> ·
                  <span className="rating-pill"><Star /> {room.rating.toFixed(1)} ({room.reviewsCount || room.trips || 120} reviews)</span>
                </div>
              </div>
              <div className="avail-rate">
                <strong>₹{room.priceNight || (room.priceHr ? room.priceHr * 10 : 1999)}</strong>
                <small>/night</small>
              </div>
            </div>
          </div>

          {/* Room Image + 4-Sides 3D Rotator */}
          <div className="avail-media">
            <div className="avail-rotator-stage">
              <AnimatePresence mode="wait" custom={sideDir}>
                <motion.img
                  key={activeSide}
                  src={sidesList[activeSide]}
                  alt={`${room.name} - ${SIDES_INFO[activeSide].label}`}
                  custom={sideDir}
                  initial={{ rotateY: sideDir * 45, opacity: 0.5, scale: 0.96 }}
                  animate={{ rotateY: 0, opacity: 1, scale: 1 }}
                  exit={{ rotateY: -sideDir * 45, opacity: 0.5, scale: 0.96 }}
                  transition={{ duration: 0.32, ease: "easeOut" }}
                  className="avail-rotator-img"
                />
              </AnimatePresence>
            </div>

            {/* Left/Right Rotate Arrows */}
            <button
              type="button"
              className="avail-rotator-btn avail-rotator-btn--left"
              onClick={() => {
                setSideDir(-1);
                setActiveSide((prev) => (prev - 1 + 4) % 4);
              }}
              aria-label="Previous room view"
            >
              <ChevronLeft fontSize="small" />
            </button>
            <button
              type="button"
              className="avail-rotator-btn avail-rotator-btn--right"
              onClick={() => {
                setSideDir(1);
                setActiveSide((prev) => (prev + 1) % 4);
              }}
              aria-label="Next room view"
            >
              <ChevronRight fontSize="small" />
            </button>

            {/* Top 360 Spin Badge */}
            <div className="avail-rotator-badge">
              <button
                type="button"
                className={`avail-spin-pill ${isSpinning ? "is-spinning" : ""}`}
                onClick={() => setIsSpinning(!isSpinning)}
              >
                <ThreeSixty fontSize="inherit" className={isSpinning ? "spin" : ""} />
                <span>{isSpinning ? "360° Viewing..." : "360° Room View"}</span>
              </button>
              <span className="avail-angle-label">
                {SIDES_INFO[activeSide].label}
              </span>
            </div>

            {/* Overlay Info */}
            <div className="avail-media__overlay">
              <span className="live-status-pill">
                <span className="live-dot" /> Sanitized &amp; Ready in {room.locality || city}
              </span>
              <span className="avail-host-pill">
                Host: {room.hostName || "Verified Hotelier"}
              </span>
            </div>

            {/* Bottom 4 Sides Pill Selector */}
            <div className="avail-side-pills">
              {SIDES_INFO.map((s, idx) => (
                <button
                  key={s.key}
                  type="button"
                  className={`avail-pill ${activeSide === idx ? "is-active" : ""}`}
                  onClick={() => {
                    setSideDir(idx >= activeSide ? 1 : -1);
                    setActiveSide(idx);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quick Specs */}
          <div className="avail-specs">
            <div className="spec-pill">
              <KingBedOutlined />
              <div>
                <small>Bed Type</small>
                <strong>{room.bedType || room.transmission || "King Bed"}</strong>
              </div>
            </div>
            <div className="spec-pill">
              <BathtubOutlined />
              <div>
                <small>Bathroom</small>
                <strong>Private Geyser</strong>
              </div>
            </div>
            <div className="spec-pill">
              <AcUnitOutlined />
              <div>
                <small>Cooling</small>
                <strong>Split AC 24h</strong>
              </div>
            </div>
            <div className="spec-pill">
              <Wifi />
              <div>
                <small>Wi-Fi</small>
                <strong>Free 100 Mbps</strong>
              </div>
            </div>
          </div>

          {/* Date & Time Slot Availability Checker */}
          <div className="avail-section">
            <div className="avail-section__title">
              <span><EventAvailable fontSize="small" /> Check Dates &amp; Room Availability</span>
              <button
                type="button"
                className="recheck-btn"
                onClick={handleRecheck}
                disabled={isChecking}
              >
                <RotateRight className={isChecking ? "spin" : ""} fontSize="small" />
                <span>{isChecking ? "Checking…" : "Verify Room"}</span>
              </button>
            </div>

            <div className="avail-datetime-grid">
              <div className="date-field">
                <label htmlFor={pickupId}>Check-in Date &amp; Time</label>
                <input
                  id={pickupId}
                  type="datetime-local"
                  value={pickup}
                  onChange={(e) => {
                    setPickup(e.target.value);
                    setCheckPassed(false);
                  }}
                />
              </div>

              <div className="date-field">
                <label htmlFor={dropoffId}>Check-out Date &amp; Time</label>
                <input
                  id={dropoffId}
                  type="datetime-local"
                  value={dropoff}
                  onChange={(e) => {
                    setDropoff(e.target.value);
                    setCheckPassed(false);
                  }}
                />
              </div>
            </div>

            {/* Live slot status alert / Rotating tyre loader */}
            <AnimatePresence mode="wait">
              {isChecking ? (
                <motion.div
                  key="checking"
                  className="avail-checking-card"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                >
                  <HotelLoader
                    compact
                    label="Verifying Room Status &amp; Cleanliness..."
                    subtext="Checking live housekeeping log, AC servicing &amp; fresh linens"
                  />
                </motion.div>
              ) : checkPassed ? (
                <motion.div
                  key="verified"
                  className="slot-verified-card"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <div className="slot-verified-left">
                    <CheckCircle className="check-ico" />
                    <div>
                      <strong>Room is 100% Available for these Dates!</strong>
                      <small>{nights} Night(s) Stay · Instant Key Card Handover</small>
                    </div>
                  </div>
                  <Chip label="Ready for Check-in" color="success" size="small" />
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Vehicle Inspection & Readiness Checklist */}
          <div className="avail-section">
            <div className="avail-section__title">
              <span><VerifiedUserOutlined fontSize="small" /> Pre-Check-in Cleanliness &amp; Quality Audit</span>
            </div>

            <div className="checklist-grid">
              <div className="check-item is-good">
                <CheckCircle fontSize="small" />
                <div>
                  <strong>Fresh Sanitized Linen</strong>
                  <small>Crisp white sheets &amp; pillows changed</small>
                </div>
              </div>
              <div className="check-item is-good">
                <CheckCircle fontSize="small" />
                <div>
                  <strong>Bathroom &amp; Geyser</strong>
                  <small>24/7 hot water verified &amp; toiletries kit</small>
                </div>
              </div>
              <div className="check-item is-good">
                <CheckCircle fontSize="small" />
                <div>
                  <strong>Couple Friendly Assurance</strong>
                  <small>100% private · Local IDs accepted</small>
                </div>
              </div>
              <div className="check-item is-good">
                <CheckCircle fontSize="small" />
                <div>
                  <strong>Smart TV &amp; Power Backup</strong>
                  <small>Full generator backup in Delhi summers</small>
                </div>
              </div>
            </div>
          </div>

          {/* Pickup & Delivery Location */}
          <div className="avail-section">
            <div className="avail-section__title">
              <span><LocationOnOutlined fontSize="small" /> Stay Options</span>
            </div>

            <div className="location-options">
              <button
                type="button"
                className={`loc-card ${delivery ? "is-selected" : ""}`}
                onClick={() => setDelivery(true)}
              >
                <CheckCircle />
                <div>
                  <strong>Couple Friendly Booking</strong>
                  <small>Unmarried couples welcome · Local ID accepted</small>
                </div>
                <span className="free-badge">GUARANTEED</span>
              </button>

              <button
                type="button"
                className={`loc-card ${!delivery ? "is-selected" : ""}`}
                onClick={() => setDelivery(false)}
              >
                <Hotel />
                <div>
                  <strong>Pay at Hotel Option</strong>
                  <small>Book now with ₹0 advance, pay during check-in</small>
                </div>
              </button>
            </div>
          </div>

          {/* Estimated Fare Preview */}
          <div className="avail-fare-box">
            <div className="fare-left">
              <span className="fare-sub">Total Room Tariff</span>
              <div className="fare-calc">
                <strong>₹{estimatedFare.toLocaleString("en-IN")}</strong>
                <small>({nights} Night{nights > 1 ? "s" : ""})</small>
              </div>
              <span className="fare-perks">Free Wi-Fi · Free Breakfast · No Hidden Charges</span>
            </div>
            <div className="fare-right">
              <Button
                variant="contained"
                size="large"
                className="proceed-book-btn"
                endIcon={<ArrowForward />}
                onClick={handleBookClick}
                disabled={!checkPassed || isChecking}
              >
                Book This Room Now
              </Button>
            </div>
          </div>
        </DialogContent>
      </motion.div>
    </Dialog>
  );
}
