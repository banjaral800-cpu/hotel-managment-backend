import { useEffect, useState } from "react";
import { Badge, Button, Drawer, IconButton, MenuItem, Select, Menu } from "@mui/material";
import {
  Close,
  Hotel,
  LocationOnOutlined,
  Menu as MenuIcon,
  Logout,
  Storefront,
  NotificationsNone,
  CalendarMonth,
} from "@mui/icons-material";
import type { User } from "../../types";
import { notificationApi, type CustomerNotification } from "../../api/notificationApi";
import "./Navbar.scss";

const links = [
  { label: "Rooms & Hotels", id: "cars" },
  { label: "Offers & Deals", id: "offers" },
  { label: "How It Works", id: "how" },
  { label: "Why Choose Us", id: "why" },
  { label: "Delhi Zones", id: "cities" },
];

export default function Navbar({
  city,
  setCity,
  availableLocations,
  currentUser,
  onLogin,
  onLogout,
  onNavigate,
  onOpenVendor,
  onOpenBookings,
}: {
  city: string;
  setCity: (c: string) => void;
  availableLocations: Array<{ id?: string | number; name: string }>;
  currentUser: User | null;
  onLogin: () => void;
  onLogout: () => void;
  onNavigate: (id: string) => void;
  onOpenVendor: () => void;
  onOpenBookings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notificationAnchor, setNotificationAnchor] = useState<null | HTMLElement>(null);
  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);

  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }

    let active = true;
    const loadNotifications = () => {
      void notificationApi.getNotifications()
        .then((items) => {
          if (active) setNotifications(items);
        })
        .catch((error: Error) => {
          console.warn("Could not load notifications:", error.message);
        });
    };

    loadNotifications();
    const intervalId = window.setInterval(loadNotifications, 30_000);
    window.addEventListener("notifications:refresh", loadNotifications);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("notifications:refresh", loadNotifications);
    };
  }, [currentUser?.id]);

  const unreadNotifications = notifications.filter((item) => !item.read).length;
  const canOpenPartner =
    Boolean(currentUser) &&
    String(currentUser?.role || "").toLowerCase() !== "admin";
  const go = (id: string) => {
    setOpen(false);
    onNavigate(id);
  };

  const initials = currentUser?.name
    ? currentUser.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U";

  return (
    <header className="navbar">
      <div className="navbar__inner container">
        <button className="navbar__logo" onClick={() => go("home")} aria-label="RoomsInDelhi home">
          <span className="navbar__logo-mark"><Hotel fontSize="small" /></span>
          <span className="navbar__logo-text">RoomsIn<em>Delhi</em></span>
        </button>

        <nav className="navbar__links">
          {links.slice(0, 4).map((l) => (
            <button key={l.id} onClick={() => go(l.id)}>{l.label}</button>
          ))}
        </nav>

        <div className="navbar__actions">
          <div className="navbar__city">
            <LocationOnOutlined className="navbar__pin" />
            <Select
              variant="standard"
              disableUnderline
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="navbar__select"
            >
              {availableLocations.map((location) => (
                <MenuItem key={location.id ?? location.name} value={location.name}>{location.name}</MenuItem>
              ))}
            </Select>
          </div>

          {currentUser ? (
            <>
            {canOpenPartner && (
              <IconButton
                className="navbar__vendor"
                aria-label="Become a hotel partner or open the vendor portal"
                title="Hotelier / Partner"
                onClick={onOpenVendor}
              >
                <Storefront />
              </IconButton>
            )}
            <IconButton
              className="navbar__notifications"
              aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ""}`}
              onClick={(event) => setNotificationAnchor(event.currentTarget)}
            >
              <Badge badgeContent={unreadNotifications} color="error">
                <NotificationsNone />
              </Badge>
            </IconButton>
            <Menu
              anchorEl={notificationAnchor}
              open={Boolean(notificationAnchor)}
              onClose={() => setNotificationAnchor(null)}
              anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
              transformOrigin={{ horizontal: "right", vertical: "top" }}
              slotProps={{ paper: { sx: { width: 360, maxWidth: "90vw", maxHeight: 420 } } }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px" }}>
                <strong>Notifications</strong>
                {unreadNotifications > 0 && (
                  <Button
                    size="small"
                    onClick={() => {
                      void notificationApi.markAllRead()
                        .then(() => setNotifications((items) => items.map((item) => ({ ...item, read: true }))))
                        .catch((error: Error) => console.error("Could not mark notifications as read:", error));
                    }}
                  >
                    Mark all read
                  </Button>
                )}
              </div>
              {notifications.length === 0 ? (
                <MenuItem disabled>No notifications yet.</MenuItem>
              ) : notifications.map((item) => (
                <MenuItem
                  key={item.id}
                  selected={!item.read}
                  onClick={() => {
                    if (!item.read) {
                      void notificationApi.markRead(item.id)
                        .then(() => setNotifications((items) =>
                          items.map((notification) => notification.id === item.id
                            ? { ...notification, read: true }
                            : notification)
                        ))
                        .catch((error: Error) => console.error("Could not mark notification as read:", error));
                    }
                    setNotificationAnchor(null);
                  }}
                  sx={{ alignItems: "flex-start", whiteSpace: "normal", py: 1.25 }}
                >
                  <span>
                    <strong style={{ display: "block" }}>{item.title}</strong>
                    <span style={{ display: "block", fontSize: 13 }}>{item.message}</span>
                    <small>{new Date(item.created_at).toLocaleString()}</small>
                  </span>
                </MenuItem>
              ))}
            </Menu>
            <div className="navbar__user">
              <button
                className="navbar__user-btn"
                onClick={(e) => setAnchorEl(e.currentTarget)}
                aria-label="Account menu"
              >
                <span className="navbar__user-avatar">{initials}</span>
                <span className="navbar__user-name">
                  Hi, {currentUser.name.split(" ")[0]}
                </span>
              </button>

              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={() => setAnchorEl(null)}
                className="navbar__user-menu"
                transformOrigin={{ horizontal: "right", vertical: "top" }}
                anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
              >
                <div className="user-menu-header">
                  <strong>{currentUser.name}</strong>
                  <small>{currentUser.email}</small>
                  <small>{currentUser.mobile}</small>
                </div>
                <MenuItem
                  onClick={() => {
                    setAnchorEl(null);
                    onOpenBookings();
                  }}
                >
                  <CalendarMonth fontSize="small" style={{ marginRight: 8 }} />
                  My Bookings
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    setAnchorEl(null);
                    onLogout();
                  }}
                  style={{ color: "#dc2626" }}
                >
                  <Logout fontSize="small" style={{ marginRight: 8 }} />
                  Log out
                </MenuItem>
              </Menu>
            </div>
            </>
          ) : (
            <Button variant="contained" className="navbar__login" onClick={onLogin}>
              Login / Signup
            </Button>
          )}

          <IconButton className="navbar__burger" onClick={() => setOpen(true)} aria-label="Open menu">
            <MenuIcon />
          </IconButton>
        </div>
      </div>

      <Drawer anchor="right" open={open} onClose={() => setOpen(false)}>
        <div className="navbar__drawer">
          <div className="navbar__drawer-head">
            <span className="navbar__logo-text">RoomsIn<em>Delhi</em></span>
            <IconButton onClick={() => setOpen(false)} aria-label="Close menu"><Close /></IconButton>
          </div>

          {canOpenPartner && (
            <div className="drawer-user-card">
              <span className="drawer-avatar">{initials}</span>
              <div>
                <strong>{currentUser.name}</strong>
                <small>{currentUser.email}</small>
                <small>{currentUser.mobile}</small>
              </div>
            </div>
          )}

          {links.map((l) => (
            <button key={l.id} className="navbar__drawer-link" onClick={() => go(l.id)}>{l.label}</button>
          ))}

          {currentUser && (
            <Button
              variant="outlined"
              onClick={() => { setOpen(false); onOpenBookings(); }}
            >
              <CalendarMonth fontSize="small" style={{ marginRight: 8 }} />
              My Bookings
            </Button>
          )}

          {currentUser && (
            <Button
              variant="outlined"
              onClick={() => { setOpen(false); onOpenVendor(); }}
            >
              <Storefront fontSize="small" style={{ marginRight: 8 }} />
              Hotelier / Partner
            </Button>
          )}

          {currentUser ? (
            <Button
              variant="outlined"
              color="error"
              onClick={() => {
                setOpen(false);
                onLogout();
              }}
              style={{ marginTop: 10, borderRadius: 100 }}
            >
              Log out ({currentUser.name.split(" ")[0]})
            </Button>
          ) : (
            <Button variant="contained" onClick={() => { setOpen(false); onLogin(); }}>
              Login / Signup
            </Button>
          )}

        </div>
      </Drawer>
    </header>
  );
}
