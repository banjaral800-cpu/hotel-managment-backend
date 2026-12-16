import { useState, useId, useEffect } from "react";
import { Dialog, DialogContent, Button, IconButton, TextField, Chip, MenuItem } from "@mui/material";
import {
  Close,
  KingBedOutlined,
  BathtubOutlined,
  ShieldOutlined,
  LocationOnOutlined,
  Hotel,
  CheckCircle,
  TagOutlined,
  CalendarMonth,
  FreeBreakfastOutlined,
} from "@mui/icons-material";
import { motion } from "motion/react";
import type { Room, User } from "../../types";
import "./BookingDialog.scss";

const fmt = (v: string) => {
  try {
    return new Date(v).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return v;
  }
};

interface BookingDialogProps {
  car: Room | null;
  city: string;
  pickup: string;
  dropoff: string;
  delivery: boolean;
  currentUser?: User | null;
  onClose: () => void;
  onProceedToPayment: (room: Room, bookingDetails: {
    city: string;
    pickup: string;
    dropoff: string;
    durationHours: number;
    delivery: boolean;
    deliveryAddress?: string;
    guestName: string;
    guestPhone: string;
    guestEmail?: string;
    licenseNumber?: string;
    rateHr: number;
    baseFare: number;
    convenienceFee: number;
    protectionFee: number;
    protectionPlan: "basic" | "zero_liability";
    couponCode?: string;
    discount: number;
    total: number;
  }) => void;
}

export default function BookingDialog({
  car: room,
  city,
  pickup,
  dropoff,
  delivery: initialDelivery,
  currentUser,
  onClose,
  onProceedToPayment,
}: BookingDialogProps) {
  const [delivery] = useState(initialDelivery);
  const [specialRequest, setSpecialRequest] = useState("Quiet room on higher floor, early check-in if possible");
  const [mealPlan, setMealPlan] = useState<"none" | "breakfast" | "all_meals">("breakfast");
  const [guestsCount, setGuestsCount] = useState(2);
  const [guestName, setGuestName] = useState(currentUser?.name || "Rohit Verma");
  const [guestPhone, setGuestPhone] = useState(currentUser?.mobile ? currentUser.mobile.replace(/\D/g, "").slice(-10) : "9845012891");
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || "user@example.com");
  const [idProofNumber, setIdProofNumber] = useState("4891 0231 9912 (Aadhaar)");
  const [coupon, setCoupon] = useState("DELHI300");
  const [couponApplied, setCouponApplied] = useState<string | null>("DELHI300");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (currentUser) {
      if (currentUser.name) setGuestName(currentUser.name);
      if (currentUser.mobile) setGuestPhone(currentUser.mobile.replace(/\D/g, "").slice(-10));
      if (currentUser.email) setGuestEmail(currentUser.email);
    }
  }, [currentUser]);

  const nameInputId = useId();
  const phoneInputId = useId();
  const emailInputId = useId();
  const idProofInputId = useId();
  const requestInputId = useId();

  if (!room) return null;

  const startMs = new Date(pickup).getTime();
  const endMs = new Date(dropoff).getTime();
  const rawHours = Math.round((endMs - startMs) / 36e5);
  const hours = rawHours > 0 ? rawHours : 24;
  const nights = Math.max(1, Math.round(hours / 24));

  const roomTariffPerNight = room.priceNight || (room.priceHr ? room.priceHr * 10 : 1999);
  const baseFare = nights * roomTariffPerNight;
  const taxesFee = Math.round(baseFare * 0.12); // 12% GST
  const mealPrice = mealPlan === "breakfast" ? 199 * nights : mealPlan === "all_meals" ? 499 * nights : 0;

  // Coupon calculation
  let discount = 0;
  if (couponApplied === "DELHI300" || couponApplied === "FIRST300") {
    discount = Math.min(300, baseFare);
  } else if (couponApplied === "COUPLE20" || couponApplied === "WEEKEND20") {
    discount = Math.round(baseFare * 0.2);
  } else if (couponApplied === "LONGSTAY15" || couponApplied === "LONGTRIP15") {
    discount = Math.round(baseFare * 0.15);
  }

  const total = Math.max(0, baseFare + taxesFee + mealPrice - discount);

  const applyCoupon = (code: string) => {
    const clean = code.trim().toUpperCase();
    if (["DELHI300", "COUPLE20", "LONGSTAY15", "FIRST300", "WEEKEND20"].includes(clean)) {
      setCouponApplied(clean);
      setCoupon(clean);
      setErrorMsg("");
    } else {
      setErrorMsg("Invalid coupon. Try DELHI300, COUPLE20, or LONGSTAY15");
      setCouponApplied(null);
    }
  };

  const handleContinue = () => {
    if (!guestName.trim()) {
      setErrorMsg("Please enter the primary guest full name as on Govt ID");
      return;
    }
    const cleanPhone = guestPhone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      return;
    }

    setErrorMsg("");
    onProceedToPayment(room, {
      city,
      pickup,
      dropoff,
      durationHours: hours,
      delivery,
      deliveryAddress: specialRequest,
      guestName: guestName.trim(),
      guestPhone: cleanPhone.startsWith("91") ? `+${cleanPhone}` : `+91 ${cleanPhone}`,
      guestEmail: guestEmail.trim() || undefined,
      licenseNumber: idProofNumber.trim() || undefined,
      rateHr: Math.round(roomTariffPerNight / 10),
      baseFare,
      convenienceFee: taxesFee,
      protectionFee: mealPrice,
      protectionPlan: mealPlan === "breakfast" ? "zero_liability" : "basic",
      couponCode: couponApplied || undefined,
      discount,
      total,
    });
  };

  return (
    <Dialog open={Boolean(room)} onClose={onClose} maxWidth="sm" fullWidth className="booking-dialog">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <div className="booking-dialog__media">
          <img src={room.image} alt={room.name} />
          <IconButton className="booking-dialog__close" onClick={onClose} aria-label="Close dialog">
            <Close fontSize="small" />
          </IconButton>
          <div className="booking-dialog__media-title">
            <span className="booking-dialog__city-badge">
              <LocationOnOutlined fontSize="inherit" /> {room.locality || city}
            </span>
            <strong>{room.name}</strong>
            <small>
              <Hotel fontSize="inherit" /> {room.hotelName || "Hotel In Delhi"} · <KingBedOutlined fontSize="inherit" /> {room.bedType || room.transmission || "King Bed"} · <BathtubOutlined fontSize="inherit" /> Geyser Attached
            </small>
          </div>
        </div>

        <DialogContent className="booking-dialog__content-inner">
          {/* Itinerary summary */}
          <div className="booking-dialog__summary">
            <div className="summary-col">
              <span>Check-in</span>
              <strong>{fmt(pickup)}</strong>
              <small>{room.locality || city}</small>
            </div>
            <div className="summary-duration">
              <CalendarMonth fontSize="small" />
              <strong>{nights} Night{nights > 1 ? "s" : ""}</strong>
            </div>
            <div className="summary-col">
              <span>Check-out</span>
              <strong>{fmt(dropoff)}</strong>
              <small>{room.locality || city}</small>
            </div>
          </div>

          {/* Meal & Dining Plan Options */}
          <div className="booking-dialog__section">
            <div className="section-label">Select Meal / Breakfast Option</div>
            <div className="delivery-pills">
              <button
                type="button"
                className={`delivery-pill ${mealPlan === "breakfast" ? "is-active" : ""}`}
                onClick={() => setMealPlan("breakfast")}
              >
                <FreeBreakfastOutlined />
                <div>
                  <strong>Breakfast Included</strong>
                  <small>Daily buffet breakfast for all guests</small>
                </div>
                <span className="free-tag">+₹199</span>
              </button>
              <button
                type="button"
                className={`delivery-pill ${mealPlan === "none" ? "is-active" : ""}`}
                onClick={() => setMealPlan("none")}
              >
                <Hotel />
                <div>
                  <strong>Room Only</strong>
                  <small>Standard room stay without meals</small>
                </div>
              </button>
            </div>
          </div>

          {/* Stay Assurances */}
          <div className="booking-dialog__section">
            <div className="section-label">Delhi Stay Guarantee</div>
            <div className="protection-grid">
              <div className="protection-card is-active">
                <div className="protection-card__head">
                  <ShieldOutlined />
                  <strong>100% Couple Friendly</strong>
                  <span className="rec-badge">Verified</span>
                </div>
                <p>Accepts unmarried couples &amp; Local Delhi NCR IDs with complete privacy.</p>
                <div className="protection-price">Free &amp; Assured</div>
              </div>

              <div className="protection-card">
                <div className="protection-card__head">
                  <CheckCircle />
                  <strong>Sanitized Room</strong>
                </div>
                <p>Fresh linens, clean towels, toiletries &amp; hot water geyser 24h.</p>
                <div className="protection-price">Included (₹0)</div>
              </div>
            </div>
          </div>

          {/* Guest Details */}
          <div className="booking-dialog__section">
            <div className="section-label-row">
              <span className="section-label">Guest Details (For Hotel Register)</span>
              {currentUser && (
                <span className="auto-filled-pill">
                  <CheckCircle fontSize="inherit" /> Signed in: {currentUser.email}
                </span>
              )}
            </div>
            <div className="booking-dialog__fields">
              <TextField
                id={nameInputId}
                label="Primary Guest Name"
                size="small"
                fullWidth
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Rohit Verma"
              />
              <TextField
                id={phoneInputId}
                label="Mobile Number (WhatsApp updates)"
                size="small"
                fullWidth
                value={guestPhone}
                onChange={(e) => setGuestPhone(e.target.value)}
                placeholder="10-digit mobile number"
              />
              <TextField
                id={emailInputId}
                label="Email Address (Hotel Voucher)"
                size="small"
                fullWidth
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="name@example.com"
              />
              <TextField
                id={idProofInputId}
                label="Govt ID Proof (Aadhaar/DL/Passport)"
                size="small"
                fullWidth
                value={idProofNumber}
                onChange={(e) => setIdProofNumber(e.target.value)}
                placeholder="Aadhaar / Voter ID"
              />
            </div>
          </div>

          {/* Number of Guests & Special Request */}
          <div className="booking-dialog__section">
            <div className="section-label">Number of Guests &amp; Preferences</div>
            <div className="booking-dialog__fields">
              <TextField
                select
                label="Guests Count"
                size="small"
                fullWidth
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5].map((num) => (
                  <MenuItem key={num} value={num}>
                    {num} Guest{num > 1 ? "s" : ""}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                id={requestInputId}
                label="Special Requests (Optional)"
                size="small"
                fullWidth
                value={specialRequest}
                onChange={(e) => setSpecialRequest(e.target.value)}
                placeholder="Early check-in, quiet room, etc."
              />
            </div>
          </div>

          {/* Coupon Code Strip */}
          <div className="booking-dialog__coupon">
            <div className="coupon-input-row">
              <TagOutlined className="tag-icon" />
              <input
                type="text"
                placeholder="Enter Coupon Code"
                value={coupon}
                onChange={(e) => setCoupon(e.target.value.toUpperCase())}
              />
              <button
                type="button"
                className="apply-coupon-btn"
                onClick={() => applyCoupon(coupon)}
              >
                Apply
              </button>
            </div>

            <div className="preset-coupons">
              <span className="preset-label">Tap to apply:</span>
              <Chip
                label="DELHI300 (₹300 off)"
                size="small"
                clickable
                color={couponApplied === "DELHI300" ? "primary" : "default"}
                onClick={() => applyCoupon("DELHI300")}
              />
              <Chip
                label="COUPLE20 (20% off)"
                size="small"
                clickable
                color={couponApplied === "COUPLE20" ? "primary" : "default"}
                onClick={() => applyCoupon("COUPLE20")}
              />
              <Chip
                label="LONGSTAY15 (15% off)"
                size="small"
                clickable
                color={couponApplied === "LONGSTAY15" ? "primary" : "default"}
                onClick={() => applyCoupon("LONGSTAY15")}
              />
            </div>

            {couponApplied && (
              <div className="coupon-success">
                <CheckCircle fontSize="small" /> Coupon <strong>{couponApplied}</strong> applied! You saved ₹{discount}
              </div>
            )}
          </div>

          {errorMsg && <div className="booking-dialog__error">{errorMsg}</div>}

          {/* Fare Summary Bill */}
          <div className="booking-dialog__bill">
            <div className="bill-line">
              <span>Room Tariff ({nights} Night{nights > 1 ? "s" : ""} × ₹{roomTariffPerNight.toLocaleString("en-IN")})</span>
              <span>₹{baseFare.toLocaleString("en-IN")}</span>
            </div>
            <div className="bill-line">
              <span>Hotel Taxes &amp; GST (12%)</span>
              <span>₹{taxesFee.toLocaleString("en-IN")}</span>
            </div>
            {mealPrice > 0 && (
              <div className="bill-line">
                <span>Breakfast Plan ({nights} days)</span>
                <span>₹{mealPrice.toLocaleString("en-IN")}</span>
              </div>
            )}
            {discount > 0 && (
              <div className="bill-line is-discount">
                <span>Coupon Discount ({couponApplied})</span>
                <span>-₹{discount.toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="bill-line is-total">
              <div>
                <strong>Total Payable</strong>
                <small>Instant Confirmation · Digital Check-in Pass</small>
              </div>
              <strong className="total-amount">₹{total.toLocaleString("en-IN")}</strong>
            </div>
          </div>

          <Button
            variant="contained"
            size="large"
            fullWidth
            onClick={handleContinue}
            className="booking-dialog__pay"
          >
            Proceed to Pay via Razorpay (₹{total.toLocaleString("en-IN")}) →
          </Button>

          <p className="booking-dialog__note">
            <CheckCircle fontSize="inherit" /> Secured by Razorpay · Free cancellation up to 24 hrs before check-in · Instant Refund
          </p>
        </DialogContent>
      </motion.div>
    </Dialog>
  );
}
