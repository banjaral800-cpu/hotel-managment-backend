import { useState, useId, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  Button,
  IconButton,
  TextField,
  InputAdornment,
} from "@mui/material";
import {
  Close,
  Hotel,
  PersonOutlined,
  MailOutlined,
  PhoneAndroidOutlined,
  LockOutlined,
  Visibility,
  VisibilityOff,
  ShieldOutlined,
  AutoAwesome,
  CheckCircle,
  Bed,
  Fingerprint,
  SupportAgent,
} from "@mui/icons-material";
import { motion, AnimatePresence } from "motion/react";
import type { User } from "../../types";
import { authApi } from "../../api/authApi";
import "./AuthDialog.scss";

const PANEL_IMAGE =
  "https://images.pexels.com/photos/14011664/pexels-photo-14011664.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=1000&w=800";

export default function AuthDialog({
  open,
  initialMode = "login",
  initialRole = "customer",
  onClose,
  onSuccess,
}: {
  open: boolean;
  initialMode?: "login" | "signup";
  initialRole?: "customer" | "vendor" | "admin";
  onClose: () => void;
  onSuccess: (user: User, mode: "login" | "signup", role: "customer" | "vendor" | "admin") => void;
}) {
  const [tab, setTab] = useState<"login" | "signup">(initialMode);
  const [accountRole, setAccountRole] = useState<"customer" | "vendor" | "admin">(
    initialRole === "admin" ? "admin" : initialRole === "vendor" ? "vendor" : "customer",
  );
  const [signupRole, setSignupRole] = useState<"customer" | "vendor">(initialRole === "vendor" ? "vendor" : "customer");
  const isVendorAuth = initialRole === "vendor";
  const isAdminAuth = initialRole === "admin";

  // Signup fields: name, email, mobile, password
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");

  // Login fields: email, password
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const loginEmailId = useId();
  const loginPassId = useId();
  const signupNameId = useId();
  const signupEmailId = useId();
  const signupMobileId = useId();
  const signupPassId = useId();

  useEffect(() => {
    if (open) {
      setTab(initialMode);
      setAccountRole(initialRole === "admin" ? "admin" : initialRole === "vendor" ? "vendor" : "customer");
      setSignupRole(initialRole === "vendor" ? "vendor" : "customer");
      setErrorMsg("");
      setShowPassword(false);
    }
  }, [open, initialMode, initialRole]);

  const resetForm = () => {
    setErrorMsg("");
    setShowPassword(false);
    setLoading(false);
  };

  const handleTabSwitch = (newTab: "login" | "signup") => {
    setTab(newTab);
    resetForm();
  };

  // Quick demo fill
  const handleQuickFill = () => {
    if (tab === "signup") {
      setName("Rohit Verma");
      setEmail("user@example.com");
      setMobile("9845012891");
      setPassword("password123");
    } else {
      setLoginEmail("user@example.com");
      setLoginPassword("password123");
    }
    setErrorMsg("");
  };

  const validateEmail = (val: string) => {
    return /^[^\s@]+@[^@\s]+\.[^\s@]+$/.test(val.trim());
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanEmail = loginEmail.trim();
    if (!cleanEmail) {
      setErrorMsg("Please enter your email address");
      return;
    }
    if (!validateEmail(cleanEmail)) {
      setErrorMsg("Please enter a valid email address (e.g. user@example.com)");
      return;
    }
    if (!loginPassword) {
      setErrorMsg("Please enter your password");
      return;
    }
    if (loginPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    const credentials = { email: cleanEmail, password: loginPassword };
    const loginRequest = accountRole === "admin"
      ? authApi.adminLogin(credentials)
      : authApi.login(credentials);

    loginRequest
      .then((res) => {
        setLoading(false);
        const token = res.access_token || (res as unknown as { token?: string }).token;
        if (token) {
          localStorage.setItem("ACCESS_TOKEN", token);
          localStorage.setItem("token", token);
        }
        if (res.refresh_token) {
          localStorage.setItem("REFRESH_TOKEN", res.refresh_token);
        }

        const authenticatedUser: User = res.user || {
          name: cleanEmail.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
          email: cleanEmail,
          mobile: "9845012891",
          role: accountRole,
        };
        if (accountRole === "admin") authenticatedUser.role = "admin";
        if (accountRole === "vendor") authenticatedUser.role = "hotel_owner";

        const userRole = String(authenticatedUser.role || "").toLowerCase();
        const loginRole = accountRole === "admin"
          ? "admin"
          : userRole === "vendor" || userRole === "hotel_owner"
            ? "vendor"
            : "customer";

        onSuccess(authenticatedUser, "login", loginRole);
        onClose();
      })
      .catch((err: Error) => {
        setLoading(false);
        setErrorMsg(err.message || "Login failed. Check your credentials.");
      });
  };

  const handleSignupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanMobile = mobile.replace(/\D/g, "");

    if (!cleanName || cleanName.length < 2) {
      setErrorMsg("Please enter your full name (minimum 2 characters)");
      return;
    }
    if (!cleanEmail || !validateEmail(cleanEmail)) {
      setErrorMsg("Please enter a valid email address (e.g. user@example.com)");
      return;
    }
    if (!/^\d{10}$/.test(cleanMobile)) {
      setErrorMsg("Please enter a valid 10-digit mobile number");
      return;
    }
    if (!password || password.length < 6) {
      setErrorMsg("Password must be at least 6 characters (e.g. password123)");
      return;
    }

    setLoading(true);
    authApi
      .signup({
        name: cleanName,
        email: cleanEmail,
        mobile: cleanMobile,
        password,
        role: signupRole === "vendor" ? "vendor" : "customer",
      })
      .then((res) => {
        setLoading(false);
        const token = res.access_token || (res as unknown as { token?: string }).token;
        if (token) {
          localStorage.setItem("ACCESS_TOKEN", token);
          localStorage.setItem("token", token);
        }
        if (res.refresh_token) {
          localStorage.setItem("REFRESH_TOKEN", res.refresh_token);
        }

        const newUser: User = res.user || {
          name: cleanName,
          email: cleanEmail,
          mobile: cleanMobile.startsWith("91") ? `+${cleanMobile}` : `+91 ${cleanMobile}`,
          role: signupRole === "vendor" ? "hotel_owner" : "customer",
        };

        onSuccess(newUser, "signup", signupRole);
        onClose();
      })
      .catch((err: Error) => {
        setLoading(false);
        setErrorMsg(err.message || "Signup failed. Please try again.");
      });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      className="auth-dialog"
    >
      <motion.div
        className="auth-dialog__shell"
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <IconButton
          className="auth-dialog__close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <Close fontSize="small" />
        </IconButton>

        {/* ─── LEFT: Luxury Hotel Visual Panel ─── */}
        <div className="auth-dialog__panel">
          <img src={PANEL_IMAGE} alt="Grand hotel lobby in New Delhi" className="auth-dialog__panel-img" />
          <div className="auth-dialog__panel-overlay" />

          <div className="auth-dialog__panel-inner">
            <div className="auth-dialog__panel-brand">
              <span className="auth-dialog__panel-mark">
                <Hotel fontSize="small" />
              </span>
              <span className="auth-dialog__panel-name">
                RoomsIn<em>Delhi</em>
              </span>
            </div>

            <div className="auth-dialog__panel-text">
              <span className="auth-dialog__panel-eyebrow">Est. 2019 · New Delhi</span>
              <h3>India's Most Loved<br />Stays in Delhi NCR</h3>
              <p>2,500+ verified rooms across Connaught Place, Aerocity, Karol Bagh &amp; South Delhi.</p>
            </div>

            <ul className="auth-dialog__panel-points">
              <li>
                <CheckCircle /> 100% Couple Friendly &amp; Privacy Assured
              </li>
              <li>
                <Fingerprint /> Accepts Local Delhi NCR Government IDs
              </li>
              <li>
                <SupportAgent /> 24×7 Hotel Concierge &amp; Front Desk
              </li>
              <li>
                <Bed /> Fresh Sanitized Beds, Linens &amp; Geyser 24h
              </li>
            </ul>
          </div>
        </div>

        {/* ─── RIGHT: Refined Gold & Navy Form Panel ─── */}
        <DialogContent className="auth-dialog__form-panel">
          <div className="auth-dialog__head">
            <h2>
              {isAdminAuth
                ? "Admin sign in"
                : tab === "login"
                  ? "Welcome back"
                  : "Create your account"}
            </h2>
            <p>
              {isAdminAuth
                ? "Sign in to the operations dashboard."
                : tab === "login"
                  ? isVendorAuth
                    ? "Sign in to manage your hotelier account."
                    : "Sign in to view bookings, digital passes &amp; instant check-in."
                  : isVendorAuth
                    ? "Create your hotelier account to list and manage your property."
                    : "Join Delhi's largest stays community in less than a minute."}
            </p>
          </div>

          {/* Luxury segmented tabs */}
          <div className="auth-dialog__tabs">
            <span className="auth-dialog__tab-glider" data-active={tab} />
            <button
              type="button"
              className={`auth-tab ${tab === "login" ? "is-active" : ""}`}
              onClick={() => handleTabSwitch("login")}
            >
              Log in
            </button>
            {!isAdminAuth && (
              <button
                type="button"
                className={`auth-tab ${tab === "signup" ? "is-active" : ""}`}
                onClick={() => handleTabSwitch("signup")}
              >
                Sign up
              </button>
            )}
          </div>

          {/* Quick demo fill helper */}
          <div className="auth-dialog__demo-banner">
            <span>Quick demo credentials</span>
            <button
              type="button"
              className="quick-fill-btn"
              onClick={handleQuickFill}
            >
              <AutoAwesome fontSize="inherit" /> Fill Example
            </button>
          </div>

          {errorMsg && (
            <div className="auth-dialog__error">
              {errorMsg}
            </div>
          )}

          {/* LOGIN FORM */}
          <AnimatePresence mode="wait">
            {tab === "login" ? (
              <motion.form
                key="login-form"
                onSubmit={handleLoginSubmit}
                className="auth-dialog__form"
                initial={{ opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 14 }}
                transition={{ duration: 0.22 }}
              >
                <div className="form-field">
                  <label htmlFor={loginEmailId}>Email Address</label>
                  <TextField
                    id={loginEmailId}
                    placeholder="user@example.com"
                    type="email"
                    fullWidth
                    size="small"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <MailOutlined fontSize="small" className="field-icon" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <div className="form-field">
                  <div className="form-field__label-row">
                    <label htmlFor={loginPassId}>Password</label>
                    <button
                      type="button"
                      className="forgot-link"
                      onClick={() => alert("Password reset link will be sent to your email.")}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <TextField
                    id={loginPassId}
                    placeholder="Enter password"
                    type={showPassword ? "text" : "password"}
                    fullWidth
                    size="small"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockOutlined fontSize="small" className="field-icon" />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              size="small"
                              onClick={() => setShowPassword(!showPassword)}
                              edge="end"
                              aria-label="Toggle password visibility"
                            >
                              {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  className="auth-dialog__submit-btn"
                  disabled={loading}
                >
                  {loading
                    ? "Signing in…"
                    : isAdminAuth
                      ? "Sign in to Admin Panel"
                      : isVendorAuth
                        ? "Sign in to Vendor Portal"
                        : "Sign in to RoomsInDelhi"}
                </Button>

                {!isAdminAuth && (
                  <div className="auth-dialog__switch-footer">
                    <span>{isVendorAuth ? "New hotel partner?" : "New to Delhi stays?"}</span>
                    <button
                      type="button"
                      className="switch-link"
                      onClick={() => handleTabSwitch("signup")}
                    >
                      {isVendorAuth ? "Create vendor account" : "Create free account"}
                    </button>
                  </div>
                )}
              </motion.form>
            ) : (
              /* SIGNUP FORM */
              <motion.form
                key="signup-form"
                onSubmit={handleSignupSubmit}
                className="auth-dialog__form"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.22 }}
              >
                <div className="form-field">
                  <label htmlFor={signupNameId}>Full Name</label>
                  <TextField
                    id={signupNameId}
                    placeholder="e.g. Rohit Verma"
                    type="text"
                    fullWidth
                    size="small"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <PersonOutlined fontSize="small" className="field-icon" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor={signupEmailId}>Email Address</label>
                  <TextField
                    id={signupEmailId}
                    placeholder="user@example.com"
                    type="email"
                    fullWidth
                    size="small"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <MailOutlined fontSize="small" className="field-icon" />
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor={signupMobileId}>Mobile Number</label>
                  <TextField
                    id={signupMobileId}
                    placeholder="10-digit mobile number"
                    type="tel"
                    fullWidth
                    size="small"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <span className="auth-prefix">
                              <PhoneAndroidOutlined fontSize="small" /> +91
                            </span>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor={signupPassId}>Password</label>
                  <TextField
                    id={signupPassId}
                    placeholder="At least 6 characters"
                    type={showPassword ? "text" : "password"}
                    fullWidth
                    size="small"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <LockOutlined fontSize="small" className="field-icon" />
                          </InputAdornment>
                        ),
                        endAdornment: (
                          <InputAdornment position="end">
                            <IconButton
                              size="small"
                              onClick={() => setShowPassword(!showPassword)}
                              edge="end"
                              aria-label="Toggle password visibility"
                            >
                              {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                            </IconButton>
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                </div>

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  fullWidth
                  className="auth-dialog__submit-btn"
                  disabled={loading}
                >
                  {loading ? "Creating account…" : "Create my account"}
                </Button>

                <div className="auth-dialog__switch-footer">
                  <span>Already a guest member?</span>
                  <button
                    type="button"
                    className="switch-link"
                    onClick={() => handleTabSwitch("login")}
                  >
                    Log in here
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="auth-dialog__assure">
            <ShieldOutlined />
            <span>Bank-grade 256-Bit SSL encryption · Your details are 100% private</span>
          </div>

          <p className="auth-dialog__terms">
            By continuing, you agree to RoomsInDelhi's <b>Terms of Service</b> and <b>Privacy Policy</b>.
          </p>
        </DialogContent>
      </motion.div>
    </Dialog>
  );
}
