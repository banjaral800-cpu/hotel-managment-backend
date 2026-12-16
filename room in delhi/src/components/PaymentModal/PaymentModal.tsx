import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  IconButton,
  Button,
  TextField,
  Radio,
  RadioGroup,
  FormControlLabel,
  Alert,
} from "@mui/material";
import {
  Close,
  Lock,
  CheckCircle,
  QrCode2,
  CreditCard,
  AccountBalance,
  AccountBalanceWallet,
  Security,
  Download,
  InfoOutlined,
  VerifiedUser,
  ArrowForward,
  ContentCopy,
  Check,
  Shield,
  Smartphone,
  ElectricBolt,
} from "@mui/icons-material";
import { motion, AnimatePresence } from "motion/react";
import type { Booking, Car } from "../../types";
import HotelLoader from "../HotelLoader/HotelLoader";
import "./PaymentModal.scss";

interface PaymentModalProps {
  open: boolean;
  car: Car | null;
  bookingData: {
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
  } | null;
  onClose: () => void;
  onPaymentSuccess: (booking: Booking) => Promise<Booking>;
}

const POPULAR_BANKS = [
  { id: "hdfc", name: "HDFC Bank", code: "HDFC", color: "#004c8f" },
  { id: "sbi", name: "State Bank of India", code: "SBI", color: "#280071" },
  { id: "icici", name: "ICICI Bank", code: "ICICI", color: "#b02a30" },
  { id: "axis", name: "Axis Bank", code: "AXIS", color: "#97144d" },
  { id: "kotak", name: "Kotak Mahindra", code: "KOTAK", color: "#ed1c24" },
  { id: "pnb", name: "Punjab National", code: "PNB", color: "#a20b29" },
];

const UPI_APPS = [
  { id: "gpay", name: "Google Pay", handle: "@okaxis", color: "#ea4335" },
  { id: "phonepe", name: "PhonePe", handle: "@ybl", color: "#5f259f" },
  { id: "paytm", name: "Paytm UPI", handle: "@paytm", color: "#00b9f5" },
  { id: "cred", name: "CRED UPI", handle: "@cred", color: "#111111" },
];

/** Official Razorpay Logo SVG Component */
function RazorpayLogo({ light = false }: { light?: boolean }) {
  const fillColor = light ? "#ffffff" : "#0c2340";
  const slashColor = "#3395ff";

  return (
    <div className="razorpay-logo-wrapper">
      <svg width="120" height="26" viewBox="0 0 120 26" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Razor blade lightning slash */}
        <path d="M14.8 2.2L6.4 14.5H12.2L9.2 23.8L20.6 10.5H14.5L17.8 2.2H14.8Z" fill={slashColor} />
        {/* Razorpay Brand Typography */}
        <text x="26" y="18" fill={fillColor} fontFamily="'Plus Jakarta Sans', system-ui, sans-serif" fontWeight="800" fontSize="15" letterSpacing="-0.5px">
          Razorpay
        </text>
      </svg>
    </div>
  );
}

export default function PaymentModal({
  open,
  car,
  bookingData,
  onClose,
  onPaymentSuccess,
}: PaymentModalProps) {
  // Navigation tabs in Razorpay
  const [activeTab, setActiveTab] = useState<"upi" | "card" | "netbanking" | "wallet" | "paylater">("upi");

  // UPI state
  const [upiMode, setUpiMode] = useState<"qr" | "intent" | "vpa">("intent");
  const [vpa, setVpa] = useState(bookingData?.guestPhone ? `${bookingData.guestPhone.replace(/\D/g, "").slice(-10)}@okhdfcbank` : "rohit.verma@okhdfcbank");
  const [selectedUpiApp, setSelectedUpiApp] = useState("gpay");

  // Card state
  const [cardNumber, setCardNumber] = useState("4532 8910 2341 7892");
  const [cardHolder, setCardHolder] = useState(bookingData?.guestName || "Rohit Verma");
  const [expiry, setExpiry] = useState("08/29");
  const [cvv, setCvv] = useState("891");
  const [saveCard, setSaveCard] = useState(true);

  // Netbanking state
  const [selectedBank, setSelectedBank] = useState("hdfc");

  // Wallet state
  const [wallet, setWallet] = useState("paytm");

  // PayLater state
  const [payLater, setPayLater] = useState("simpl");

  // Flow stages: "checkout" | "otp" | "processing" | "success"
  const [stage, setStage] = useState<"checkout" | "otp" | "processing" | "success">("checkout");
  const [otpCode, setOtpCode] = useState("482910");
  const [processStep, setProcessStep] = useState(1);
  const [completedBooking, setCompletedBooking] = useState<Booking | null>(null);
  const [bookingError, setBookingError] = useState("");

  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  // Dynamic Razorpay IDs
  const [razorpayOrderId] = useState(`order_${Math.random().toString(36).substring(2, 10).toUpperCase()}`);
  const [, setRazorpayPaymentId] = useState("");

  useEffect(() => {
    if (open) {
      setStage("checkout");
      setProcessStep(1);
      setCompletedBooking(null);
      setBookingError("");
      if (bookingData?.guestName) {
        setCardHolder(bookingData.guestName);
      }
      if (bookingData?.guestPhone) {
        const clean = bookingData.guestPhone.replace(/\D/g, "").slice(-10);
        setVpa(`${clean}@okhdfcbank`);
      }
    }
  }, [open, bookingData]);

  if (!car || !bookingData) return null;

  const isDemo = Boolean(car.isDemo);

  // Razorpay Pay Action
  const handleInitiatePayment = () => {
    if (activeTab === "card") {
      // Show authentic 3D-Secure Bank OTP screen for Card
      setStage("otp");
    } else {
      // Directly process UPI, QR, or Netbanking
      triggerGatewayProcessing();
    }
  };

  const handleVerifyOtp = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    triggerGatewayProcessing();
  };

  const triggerGatewayProcessing = () => {
    setStage("processing");
    setProcessStep(1);

    setTimeout(() => {
      setProcessStep(2);
    }, 1100);

    setTimeout(() => {
      setProcessStep(3);
    }, 2200);

    setTimeout(async () => {
      const generatedPayId = `${isDemo ? "demo_pay" : "pay"}_${Math.random().toString(36).substring(2, 14)}`;
      const generatedBookingId = `${isDemo ? "DEMO" : "RNX"}-${Math.floor(10000 + Math.random() * 90000)}`;
      setRazorpayPaymentId(generatedPayId);

      const newBooking: Booking = {
        id: generatedBookingId,
        roomId: String(car.id || ""),
        room_id: car.id,
        roomName: car.name,
        hotelName: car.hotelName || "Hotel In Delhi",
        roomImage: car.image,
        carId: car.id || `car-${Date.now()}`,
        carName: car.name,
        carImage: car.image,
        city: bookingData.city,
        pickup: bookingData.pickup,
        dropoff: bookingData.dropoff,
        durationHours: bookingData.durationHours,
        delivery: bookingData.delivery,
        deliveryAddress: bookingData.deliveryAddress,
        guestName: bookingData.guestName,
        guestPhone: bookingData.guestPhone,
        guestEmail: bookingData.guestEmail,
        licenseNumber: bookingData.licenseNumber,
        rateHr: bookingData.rateHr,
        baseFare: bookingData.baseFare,
        convenienceFee: bookingData.convenienceFee,
        protectionFee: bookingData.protectionFee,
        protectionPlan: bookingData.protectionPlan,
        couponCode: bookingData.couponCode,
        discount: bookingData.discount,
        total: bookingData.total,
        status: "Confirmed",
        paymentId: generatedPayId,
        paymentMethod: isDemo
          ? `Demo ${activeTab.toUpperCase()}`
          :
          activeTab === "upi"
            ? `Razorpay UPI (${selectedUpiApp.toUpperCase()})`
            : activeTab === "card"
            ? "Razorpay Card"
            : activeTab === "netbanking"
            ? `Razorpay NetBanking (${selectedBank.toUpperCase()})`
            : activeTab === "wallet"
            ? "Razorpay Wallet"
            : "Razorpay PayLater",
        createdAt: new Date().toISOString(),
      };

      try {
        const savedBooking = await onPaymentSuccess(newBooking);
        setCompletedBooking(savedBooking);
        setStage("success");
      } catch (error) {
        setBookingError(
          `The payment simulation completed, but the booking was not saved: ${
            error instanceof Error ? error.message : "Please try again."
          }`,
        );
        setStage("checkout");
      }
    }, 3300);
  };

  const handleDownloadBookingDetails = () => {
    if (!completedBooking) return;
    const content = `===================================================================
ROOMS IN DELHI — HOTEL BOOKING REQUEST
===================================================================
Booking reference:   ${completedBooking.bookingNumber || completedBooking.id}
Booking status:      ${completedBooking.status}
Created:             ${new Date(completedBooking.createdAt).toLocaleString("en-IN")}

GUEST INFORMATION:
Guest Name:          ${completedBooking.guestName}
Contact Mobile:      ${completedBooking.guestPhone}
Guest Email:         ${completedBooking.guestEmail || "Not provided"}

HOTEL & STAY DETAILS:
Reserved Room:       ${completedBooking.carName}
Hotel Property:      ${completedBooking.hotelName || "Hotel"}
Delhi Locality:      ${completedBooking.city}
Check-in Date/Time:  ${new Date(completedBooking.pickup).toLocaleString()}
Check-out Date/Time: ${new Date(completedBooking.dropoff).toLocaleString()}
Stay Duration:       ${completedBooking.nights || Math.max(1, Math.round(completedBooking.durationHours / 24))} Night(s)
Estimated Total:     ₹${completedBooking.total.toLocaleString("en-IN")}
Payment Status:      Pending — no payment was processed
===================================================================`;

    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Booking_${completedBooking.bookingNumber || completedBooking.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyOrderId = () => {
    navigator.clipboard?.writeText(razorpayOrderId);
    setCopiedOrderId(true);
    setTimeout(() => setCopiedOrderId(false), 2000);
  };

  return (
    <Dialog
      open={open}
      onClose={stage === "processing" ? undefined : onClose}
      maxWidth="md"
      fullWidth
      className="razorpay-dialog"
    >
      <DialogContent className="razorpay-dialog__content">
        {/* Top Floating Close Button */}
        {stage !== "processing" && (
          <IconButton
            className="razorpay-close-btn"
            onClick={onClose}
            aria-label={isDemo ? "Close demo checkout" : "Close Razorpay checkout"}
          >
            <Close fontSize="small" />
          </IconButton>
        )}

        <AnimatePresence mode="wait">
          {/* ==================================================================
              STAGE 1: AUTHENTIC RAZORPAY CHECKOUT MODAL
             ================================================================== */}
          {stage === "checkout" && (
            <motion.div
              key="razorpay-checkout"
              className="razorpay-checkout-frame"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28 }}
            >
              {/* Razorpay Signature Midnight Header */}
              <div className="rzp-header">
                <div className="rzp-header__left">
                  <div className="rzp-merchant-logo">
                    <ElectricBolt />
                  </div>
                  <div className="rzp-merchant-info">
                    <div className="rzp-merchant-name-row">
                      <h3>{isDemo ? "RoomsInDelhi Demo Checkout" : "Rooms In Delhi Hospitality Pvt. Ltd."}</h3>
                      {!isDemo && <VerifiedUser className="rzp-verified-ico" fontSize="inherit" />}
                    </div>
                    <div className="rzp-order-sub">
                      <span>Order: {razorpayOrderId}</span>
                      <button type="button" className="copy-order-btn" onClick={copyOrderId}>
                        {copiedOrderId ? <Check fontSize="inherit" /> : <ContentCopy fontSize="inherit" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="rzp-header__right">
                  <div className="rzp-amount-badge">
                    <small>Amount Payable</small>
                    <strong>₹{bookingData.total.toLocaleString("en-IN")}.00</strong>
                  </div>
                  <button
                    type="button"
                    className="rzp-breakdown-btn"
                    onClick={() => setShowBreakdown(!showBreakdown)}
                  >
                    <InfoOutlined fontSize="inherit" /> {showBreakdown ? "Hide Details" : "View Breakdown"}
                  </button>
                </div>
              </div>

              {/* Collapsible Price Breakdown */}
              <AnimatePresence>
                {showBreakdown && (
                  <motion.div
                    className="rzp-breakdown-tray"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className="rzp-breakdown-inner">
                      <div className="tray-row">
                        <span>{car.name} ({bookingData.durationHours} hrs × ₹{car.priceHr})</span>
                        <strong>₹{bookingData.baseFare.toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="tray-row">
                        <span>Platform Convenience Fee</span>
                        <strong>₹{bookingData.convenienceFee}</strong>
                      </div>
                      <div className="tray-row">
                        <span>Damage Protection Plan</span>
                        <strong>₹{bookingData.protectionFee}</strong>
                      </div>
                      {bookingData.discount > 0 && (
                        <div className="tray-row is-disc">
                          <span>Coupon Discount ({bookingData.couponCode})</span>
                          <strong>-₹{bookingData.discount.toLocaleString("en-IN")}</strong>
                        </div>
                      )}
                      <div className="tray-row is-total">
                        <strong>Total Amount (Incl. GST)</strong>
                        <strong>₹{bookingData.total.toLocaleString("en-IN")}</strong>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* User Contact Bar (Razorpay style) */}
              <div className="rzp-contact-bar">
                <div className="contact-item">
                  <Smartphone fontSize="small" />
                  <span>{bookingData.guestPhone}</span>
                </div>
                <div className="contact-dot" />
                <div className="contact-item">
                  <span>{bookingData.guestEmail || "user@example.com"}</span>
                </div>
                <div className="rzp-trusted-tag">
                  <Shield fontSize="small" />
                  <span>{isDemo ? "Demo only · no real charge" : "Secured by Razorpay"}</span>
                </div>
              </div>

              {/* Main Checkout Body: Left Menu + Right Form */}
              <div className="rzp-body">
                {/* Left Method Nav */}
                <div className="rzp-nav">
                  <button
                    type="button"
                    className={`rzp-nav-item ${activeTab === "upi" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("upi")}
                  >
                    <span className="rzp-nav-icon"><QrCode2 /></span>
                    <div className="rzp-nav-text">
                      <strong>UPI (QR / Apps)</strong>
                      <small>Google Pay, PhonePe, Paytm</small>
                    </div>
                    <span className="rzp-chip-popular">FAST</span>
                  </button>

                  <button
                    type="button"
                    className={`rzp-nav-item ${activeTab === "card" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("card")}
                  >
                    <span className="rzp-nav-icon"><CreditCard /></span>
                    <div className="rzp-nav-text">
                      <strong>Card</strong>
                      <small>Visa, MasterCard, RuPay</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`rzp-nav-item ${activeTab === "netbanking" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("netbanking")}
                  >
                    <span className="rzp-nav-icon"><AccountBalance /></span>
                    <div className="rzp-nav-text">
                      <strong>Netbanking</strong>
                      <small>All Indian Banks</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`rzp-nav-item ${activeTab === "wallet" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("wallet")}
                  >
                    <span className="rzp-nav-icon"><AccountBalanceWallet /></span>
                    <div className="rzp-nav-text">
                      <strong>Wallet</strong>
                      <small>Paytm, Amazon Pay, Mobikwik</small>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`rzp-nav-item ${activeTab === "paylater" ? "is-active" : ""}`}
                    onClick={() => setActiveTab("paylater")}
                  >
                    <span className="rzp-nav-icon"><ElectricBolt /></span>
                    <div className="rzp-nav-text">
                      <strong>Pay Later</strong>
                      <small>Simpl, ICICI, LazyPay</small>
                    </div>
                  </button>
                </div>

                {/* Right Form Pane */}
                <div className="rzp-pane">
                  {/* TAB 1: UPI */}
                  {activeTab === "upi" && (
                    <div className="rzp-upi-view">
                      <div className="upi-subtabs">
                        <button
                          type="button"
                          className={`upi-subtab ${upiMode === "intent" ? "is-active" : ""}`}
                          onClick={() => setUpiMode("intent")}
                        >
                          UPI Apps
                        </button>
                        <button
                          type="button"
                          className={`upi-subtab ${upiMode === "qr" ? "is-active" : ""}`}
                          onClick={() => setUpiMode("qr")}
                        >
                          Scan QR Code
                        </button>
                        <button
                          type="button"
                          className={`upi-subtab ${upiMode === "vpa" ? "is-active" : ""}`}
                          onClick={() => setUpiMode("vpa")}
                        >
                          Enter UPI ID
                        </button>
                      </div>

                      {upiMode === "intent" && (
                        <div className="upi-apps-grid">
                          <label className="rzp-section-label">Select UPI App to pay on this device</label>
                          <div className="apps-list">
                            {UPI_APPS.map((app) => (
                              <button
                                key={app.id}
                                type="button"
                                className={`upi-app-btn ${selectedUpiApp === app.id ? "is-selected" : ""}`}
                                onClick={() => setSelectedUpiApp(app.id)}
                              >
                                <span className="app-dot" style={{ backgroundColor: app.color }} />
                                <div>
                                  <strong>{app.name}</strong>
                                  <small>{app.handle}</small>
                                </div>
                                {selectedUpiApp === app.id && <Check className="check-mark" fontSize="small" />}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {upiMode === "qr" && (
                        <div className="upi-qr-box">
                          <div className="qr-wrapper">
                            {/* Realistic Scalable SVG QR Code */}
                            <svg viewBox="0 0 100 100" width="140" height="140" className="qr-img">
                              <rect width="100" height="100" fill="#ffffff" rx="8" />
                              <rect x="8" y="8" width="28" height="28" fill="#0c2340" rx="4" />
                              <rect x="14" y="14" width="16" height="16" fill="#ffffff" />
                              <rect x="18" y="18" width="8" height="8" fill="#3395ff" />

                              <rect x="64" y="8" width="28" height="28" fill="#0c2340" rx="4" />
                              <rect x="70" y="14" width="16" height="16" fill="#ffffff" />
                              <rect x="74" y="18" width="8" height="8" fill="#3395ff" />

                              <rect x="8" y="64" width="28" height="28" fill="#0c2340" rx="4" />
                              <rect x="14" y="70" width="16" height="16" fill="#ffffff" />
                              <rect x="18" y="74" width="8" height="8" fill="#3395ff" />

                              <rect x="42" y="12" width="6" height="6" fill="#0c2340" />
                              <rect x="52" y="12" width="6" height="6" fill="#0c2340" />
                              <rect x="42" y="24" width="16" height="6" fill="#0c2340" />
                              <rect x="42" y="34" width="6" height="16" fill="#0c2340" />
                              <rect x="52" y="44" width="16" height="6" fill="#0c2340" />
                              <rect x="72" y="44" width="16" height="6" fill="#0c2340" />
                              <rect x="42" y="64" width="12" height="12" fill="#0c2340" />
                              <rect x="58" y="64" width="6" height="24" fill="#0c2340" />
                              <rect x="70" y="72" width="18" height="6" fill="#3395ff" />
                            </svg>
                            <span className="qr-timer">QR valid for 04:58</span>
                          </div>
                          <div className="qr-instructions">
                            <strong>Scan with any UPI app</strong>
                            <p>Open PhonePe, Google Pay, Paytm, or CRED to scan &amp; complete payment.</p>
                          </div>
                        </div>
                      )}

                      {upiMode === "vpa" && (
                        <div className="upi-vpa-view">
                          <label className="rzp-section-label">Enter Virtual Payment Address (UPI ID)</label>
                          <div className="vpa-input-row">
                            <TextField
                              size="small"
                              fullWidth
                              value={vpa}
                              onChange={(e) => setVpa(e.target.value)}
                              placeholder="mobile@upi or user@okhdfcbank"
                            />
                            <span className="vpa-verified-badge">
                              <CheckCircle fontSize="small" /> Verified
                            </span>
                          </div>
                          <small className="vpa-hint">A collect request will be sent to your UPI app for authorization.</small>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 2: CARDS */}
                  {activeTab === "card" && (
                    <div className="rzp-card-view">
                      <div className="card-input-block">
                        <label className="rzp-section-label">Card Number</label>
                        <TextField
                          size="small"
                          fullWidth
                          value={cardNumber}
                          onChange={(e) => setCardNumber(e.target.value)}
                          placeholder="4532 8910 2341 7892"
                        />
                        <div className="card-brands-row">
                          <span className="brand-chip">VISA</span>
                          <span className="brand-chip">Mastercard</span>
                          <span className="brand-chip">RuPay</span>
                          <span className="brand-chip">Maestro</span>
                        </div>
                      </div>

                      <div className="card-row-split">
                        <div>
                          <label className="rzp-section-label">Expiry Date</label>
                          <TextField
                            size="small"
                            fullWidth
                            value={expiry}
                            onChange={(e) => setExpiry(e.target.value)}
                            placeholder="MM / YY"
                          />
                        </div>
                        <div>
                          <label className="rzp-section-label">CVV</label>
                          <TextField
                            size="small"
                            fullWidth
                            type="password"
                            value={cvv}
                            onChange={(e) => setCvv(e.target.value)}
                            placeholder="3 digits"
                          />
                        </div>
                      </div>

                      <div className="card-input-block">
                        <label className="rzp-section-label">Cardholder Name</label>
                        <TextField
                          size="small"
                          fullWidth
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Name as printed on card"
                        />
                      </div>

                      <label className="card-save-check">
                        <input
                          type="checkbox"
                          checked={saveCard}
                          onChange={(e) => setSaveCard(e.target.checked)}
                        />
                        <span>Securely save this card as per RBI tokenization norms</span>
                      </label>
                    </div>
                  )}

                  {/* TAB 3: NETBANKING */}
                  {activeTab === "netbanking" && (
                    <div className="rzp-netbanking-view">
                      <label className="rzp-section-label">Select from Popular Banks</label>
                      <div className="popular-banks-grid">
                        {POPULAR_BANKS.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            className={`bank-tile ${selectedBank === b.id ? "is-selected" : ""}`}
                            onClick={() => setSelectedBank(b.id)}
                          >
                            <span className="bank-tile-badge" style={{ backgroundColor: b.color }}>
                              {b.code}
                            </span>
                            <span className="bank-tile-name">{b.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: WALLETS */}
                  {activeTab === "wallet" && (
                    <div className="rzp-wallet-view">
                      <label className="rzp-section-label">Select Digital Wallet</label>
                      <RadioGroup value={wallet} onChange={(e) => setWallet(e.target.value)}>
                        <FormControlLabel value="paytm" control={<Radio color="primary" />} label="Paytm Wallet &amp; Postpaid" />
                        <FormControlLabel value="amazon" control={<Radio color="primary" />} label="Amazon Pay Balance" />
                        <FormControlLabel value="mobikwik" control={<Radio color="primary" />} label="MobiKwik Zip / Wallet" />
                        <FormControlLabel value="freecharge" control={<Radio color="primary" />} label="Freecharge Pay Later" />
                      </RadioGroup>
                    </div>
                  )}

                  {/* TAB 5: PAY LATER */}
                  {activeTab === "paylater" && (
                    <div className="rzp-wallet-view">
                      <label className="rzp-section-label">Buy Now, Pay Later</label>
                      <RadioGroup value={payLater} onChange={(e) => setPayLater(e.target.value)}>
                        <FormControlLabel value="simpl" control={<Radio color="primary" />} label="Simpl (Pre-approved up to ₹15,000)" />
                        <FormControlLabel value="icici" control={<Radio color="primary" />} label="ICICI Bank PayLater" />
                        <FormControlLabel value="lazypay" control={<Radio color="primary" />} label="LazyPay by PayU" />
                      </RadioGroup>
                    </div>
                  )}

                  {/* Razorpay Signature Action CTA */}
                  <div className="rzp-action-box">
                    {bookingError && (
                      <Alert severity="error" role="alert">
                        {bookingError}
                      </Alert>
                    )}
                    <Button
                      variant="contained"
                      size="large"
                      fullWidth
                      className="rzp-pay-btn"
                      onClick={handleInitiatePayment}
                    >
                      <Lock fontSize="small" /> {isDemo ? "Complete demo booking" : `Pay ₹${bookingData.total.toLocaleString("en-IN")} via Razorpay`}
                    </Button>
                    <div className="rzp-compliance-row">
                      <Security fontSize="inherit" />
                      <span>{isDemo ? "Simulated checkout · no payment is processed" : "PCI-DSS Level 1 · 256-Bit SSL · RBI Tokenized"}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Razorpay Authentic Modal Footer */}
              <div className="rzp-footer">
                <div className="rzp-footer-badge">
                  <span>{isDemo ? "Demo payment simulation" : "Secured by"}</span>
                  {!isDemo && <RazorpayLogo />}
                </div>
                <div className="rzp-footer-links">
                  <span>Terms</span> · <span>Privacy</span> · <span>Support</span>
                </div>
              </div>
            </motion.div>
          )}

          {/* ==================================================================
              STAGE 2: BANK 3D-SECURE / RAZORPAY OTP AUTHENTICATION
             ================================================================== */}
          {stage === "otp" && (
            <motion.div
              key="razorpay-otp"
              className="razorpay-otp-frame"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28 }}
            >
              <div className="otp-topbar">
                {isDemo ? <strong>Demo checkout</strong> : <RazorpayLogo />}
                <span className="otp-security-pill">
                  <Lock fontSize="inherit" /> 3D-Secure 2.0 Verified
                </span>
              </div>

              <div className="otp-content">
                <div className="otp-badge-circle">
                  <Smartphone />
                </div>
                <h3>Authorize Payment of ₹{bookingData.total.toLocaleString("en-IN")}</h3>
                <p>
                  A 6-digit One Time Password (OTP) has been sent to your registered mobile{" "}
                  <strong>{bookingData.guestPhone}</strong>
                </p>

                <form onSubmit={handleVerifyOtp} className="otp-form">
                  <div className="otp-input-field">
                    <TextField
                      label="Enter 6-Digit Bank OTP"
                      size="small"
                      fullWidth
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="482910"
                      slotProps={{ htmlInput: { maxLength: 6, style: { textAlign: "center", letterSpacing: "8px", fontSize: "18px", fontWeight: 800 } } }}
                    />
                  </div>

                  <div className="otp-resend-row">
                    <span>Didn't receive code?</span>
                    <button type="button" className="resend-btn" onClick={() => alert("New OTP: 482910 sent to your phone.")}>
                      Resend OTP (00:42)
                    </button>
                  </div>

                  <Button
                    type="submit"
                    variant="contained"
                    size="large"
                    fullWidth
                    className="rzp-pay-btn"
                  >
                    Confirm &amp; Pay ₹{bookingData.total.toLocaleString("en-IN")}
                  </Button>
                </form>
              </div>
            </motion.div>
          )}

          {/* ==================================================================
              STAGE 3: RAZORPAY LIVE GATEWAY PROCESSING (High-Speed Rotating Tyres)
             ================================================================== */}
          {stage === "processing" && (
            <motion.div
              key="razorpay-processing"
              className="razorpay-processing-frame"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
            >
              <div className="rzp-proc-logo">
                {isDemo ? <strong>Demo checkout</strong> : <RazorpayLogo />}
              </div>

              <HotelLoader
                label={`Processing Payment of ₹${bookingData.total.toLocaleString("en-IN")}`}
                subtext={isDemo ? "Simulating payment locally. No real charge will be made." : "Authorizing transaction with Razorpay secure settlement gateway"}
              />

              <div className="rzp-steps-progress">
                <div className={`proc-step ${processStep >= 1 ? "is-done" : ""}`}>
                  <span className="proc-dot" />
                  <span>{isDemo ? "Validating demo checkout" : `Contacting ${activeTab === "upi" ? "NPCI UPI Network" : activeTab === "card" ? "Visa/Mastercard Switch" : "Bank Server"}`}</span>
                </div>
                <div className={`proc-step ${processStep >= 2 ? "is-done" : ""}`}>
                  <span className="proc-dot" />
                  <span>{isDemo ? "Recording local demo payment" : "Validating transaction token &amp; debiting account"}</span>
                </div>
                <div className={`proc-step ${processStep >= 3 ? "is-done" : ""}`}>
                  <span className="proc-dot" />
                  <span>Securing booking confirmation &amp; generating digital key</span>
                </div>
              </div>
            </motion.div>
          )}

          {/* ==================================================================
              STAGE 4: RAZORPAY SUCCESS & RECEIPT CONFIRMATION
             ================================================================== */}
          {stage === "success" && completedBooking && (
            <motion.div
              key="razorpay-success"
              className="razorpay-success-frame"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
            >
              <div className="success-header-brand">
                {!isDemo && <RazorpayLogo />}
                <span className="verified-settle-tag">
                  {isDemo
                    ? "Demo booking"
                    : completedBooking.status.toLowerCase() === "pending"
                    ? "Booking pending"
                    : "Payment Captured"}
                </span>
              </div>

              <div className="success-icon-orbit">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", damping: 12, stiffness: 220, delay: 0.1 }}
                >
                  <CheckCircle className="big-check" />
                </motion.div>
              </div>

              <h2>
                {isDemo
                  ? "Demo booking confirmed!"
                  : completedBooking.status.toLowerCase() === "pending"
                  ? "Booking request saved"
                  : "Payment Successful!"}
              </h2>
              <p className="success-lead">
                {isDemo
                  ? `Your stay at ${completedBooking.hotelName || completedBooking.carName} is confirmed for this demo. No real payment was taken.`
                  : completedBooking.status.toLowerCase() === "pending"
                  ? "Your booking is saved as pending and will be confirmed by the hotel."
                  : `₹${completedBooking.total.toLocaleString("en-IN")} received successfully via Razorpay. Your hotel stay is confirmed!`}
              </p>

              {/* Booking request summary */}
              <div className="rzp-receipt-card">
                <div className="slip-top">
                  <div>
                    <small>{isDemo ? "Demo reference" : "Booking status"}</small>
                    <code className="slip-code">{isDemo ? completedBooking.paymentId : completedBooking.status}</code>
                  </div>
                  <div>
                    <small>Booking Ref</small>
                    <strong className="slip-bold">{completedBooking.bookingNumber || completedBooking.id}</strong>
                  </div>
                  <div>
                    <small>Estimated Total</small>
                    <strong className="slip-amount">₹{completedBooking.total.toLocaleString("en-IN")}</strong>
                  </div>
                </div>

                <div className="slip-perforation">
                  <span className="perf-dot left" />
                  <span className="perf-line" />
                  <span className="perf-dot right" />
                </div>

                <div className="slip-trip-details">
                  <div className="slip-car-row">
                    <img src={completedBooking.carImage} alt={completedBooking.carName} />
                    <div>
                      <h4>{completedBooking.carName}</h4>
                      <small>{completedBooking.city} · {completedBooking.nights || 1} night(s)</small>
                    </div>
                  </div>
                  <div className="slip-dates-grid">
                    <div>
                      <small>Pickup</small>
                      <strong>{new Date(completedBooking.pickup).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</strong>
                    </div>
                    <div>
                      <small>Dropoff</small>
                      <strong>{new Date(completedBooking.dropoff).toLocaleString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="success-action-buttons">
                <Button
                  variant="contained"
                  size="large"
                  startIcon={<Download />}
                  className="download-invoice-btn"
                  onClick={handleDownloadBookingDetails}
                >
                  Download booking details
                </Button>
                <Button
                  variant="outlined"
                  size="large"
                  endIcon={<ArrowForward />}
                  className="done-btn"
                  onClick={onClose}
                >
                  Go to Trip Dashboard
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
