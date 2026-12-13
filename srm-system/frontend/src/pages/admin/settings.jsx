import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package,
  TrendingUp,
  CheckCircle2,
  Save,
  RotateCcw,
  Settings2,
  X,
  AlertCircle,
  Info,
} from "lucide-react";
import "./Settings.css";

const API_URL = "https://srm-system-tldk.onrender.com/api/settings";

const defaultSettings = {
  allow_low_quantity: false,
  allow_high_quantity: false,
};

function Settings() {
  const [settings, setSettings] = useState(defaultSettings);
  const [originalSettings, setOriginalSettings] = useState(defaultSettings);

  const [popup, setPopup] = useState({
    show: false,
    type: "success",
    message: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // AUTH TOKEN
  const getToken = () =>
    localStorage.getItem("procureflow_token") ||
    sessionStorage.getItem("procureflow_token");

  // SHOW POPUP
  const showPopup = (type, message) => {
    setPopup({
      show: true,
      type,
      message,
    });
  };

  // CLOSE POPUP
  const closePopup = () => {
    setPopup((prev) => ({
      ...prev,
      show: false,
    }));
  };

  // AUTO CLOSE POPUP
  useEffect(() => {
    if (!popup.show) return;

    const timer = setTimeout(() => {
      closePopup();
    }, 3000);

    return () => clearTimeout(timer);
  }, [popup.show, popup.message]);

  // FETCH SETTINGS
  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const token = getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const response = await fetch(API_URL, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load admin settings.");
      }

      const loadedSettings = {
        allow_low_quantity: data.data.allow_low_quantity ?? false,

        allow_high_quantity: data.data.allow_high_quantity ?? false,
      };

      setSettings(loadedSettings);
      setOriginalSettings(loadedSettings);
    } catch (error) {
      showPopup("error", error.message);
    } finally {
      setLoading(false);
    }
  };

  // TOGGLE PERMISSION
  const toggleSetting = (key) => {
    setSettings((previous) => ({
      ...previous,
      [key]: !previous[key],
    }));
  };

  // SAVE SETTINGS
  const saveSettings = async () => {
    try {
      setSaving(true);

      const token = getToken();

      if (!token) {
        throw new Error("Please log in again.");
      }

      const changedSettings = Object.keys(settings).filter(
        (key) => settings[key] !== originalSettings[key],
      );

      if (changedSettings.length === 0) {
        showPopup("info", "No changes to save.");
        return;
      }

      for (const key of changedSettings) {
        const response = await fetch(API_URL, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            setting_key: key,
            setting_value: settings[key],
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to save settings.");
        }
      }

      setOriginalSettings({ ...settings });

      showPopup("success", "Quantity permissions saved successfully!");
    } catch (error) {
      showPopup("error", error.message);
    } finally {
      setSaving(false);
    }
  };

  // RESET SETTINGS
  const resetSettings = () => {
    setSettings({ ...originalSettings });

    showPopup("info", "Unsaved changes have been restored.");
  };

  // ACTIVE PERMISSION COUNT
  const activeCount =
    Number(settings.allow_low_quantity) + Number(settings.allow_high_quantity);

  // LOADING
  if (loading) {
    return <div className="order-settings-page">Loading admin settings...</div>;
  }

  return (
    <div className="order-settings-page">
      {/* POPUP NOTIFICATION */}
      <AnimatePresence>
        {popup.show && (
          <motion.div
            className={`settings-popup ${popup.type}`}
            initial={{
              opacity: 0,
              y: -35,
              scale: 0.9,
            }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
            }}
            exit={{
              opacity: 0,
              y: -20,
              scale: 0.9,
            }}
            transition={{ duration: 0.3 }}>
            <div className="settings-popup-icon">
              {popup.type === "success" && <CheckCircle2 size={23} />}

              {popup.type === "error" && <AlertCircle size={23} />}

              {popup.type === "info" && <Info size={23} />}
            </div>

            <div className="settings-popup-content">
              <strong>
                {popup.type === "success"
                  ? "Success!"
                  : popup.type === "error"
                    ? "Something went wrong!"
                    : "Information"}
              </strong>

              <p>{popup.message}</p>
            </div>

            <button
              type="button"
              className="settings-popup-close"
              onClick={closePopup}
              aria-label="Close notification">
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PAGE HEADER */}
      <div className="order-settings-header">
        <div>
          <span className="order-settings-eyebrow">ADMIN CONFIGURATION</span>

          <h1>Permission Settings</h1>

          <p>
            Control minimum and maximum quantity limits for staff transactions.
          </p>
        </div>

        <div className="order-settings-header-icon">
          <Settings2 size={25} />
        </div>
      </div>

      {/* SUMMARY */}
      <div className="order-settings-summary">
        <div>
          <span>Active Permissions</span>

          <h2>
            {activeCount}
            <small> / 2</small>
          </h2>
        </div>

        <span className="order-settings-status">
          <span />
          Admin Configuration
        </span>
      </div>

      {/* SECTION HEADING */}
      <div className="order-options-heading">
        <div>
          <h2>Quantity Permissions</h2>

          <p>Enable or disable low and high quantity entries for staff.</p>
        </div>
      </div>

      {/* PERMISSION CARDS */}
      <div className="order-options-grid">
        {/* LOW QUANTITY */}
        <motion.div
          className={`order-option-card small-option ${
            settings.allow_low_quantity ? "option-enabled" : "option-disabled"
          }`}
          whileHover={{ y: -5 }}>
          <div className="order-option-top">
            <div className="order-option-icon small-icon">
              <Package size={27} />
            </div>

            <span
              className={`order-option-badge ${
                settings.allow_low_quantity ? "enabled" : "disabled"
              }`}>
              {settings.allow_low_quantity ? "Enabled" : "Disabled"}
            </span>
          </div>

          <h3>Low Quantity Permission</h3>

          <p className="order-option-description">
            Allow staff to enter product quantities below the minimum standard
            limit of 10 units.
          </p>

          <div className="order-example">
            <span>Minimum Limit</span>
            <strong>10 Units</strong>
          </div>

          <div className="order-option-divider" />

          <div className="order-option-footer">
            <div>
              <strong>Allow Low Quantities</strong>
              <span>Enable quantities below 10 units</span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.allow_low_quantity}
              className={`order-toggle ${
                settings.allow_low_quantity ? "active" : ""
              }`}
              onClick={() => toggleSetting("allow_low_quantity")}
              disabled={saving}>
              <span />
            </button>
          </div>
        </motion.div>

        {/* HIGH QUANTITY */}
        <motion.div
          className={`order-option-card bulk-option ${
            settings.allow_high_quantity ? "option-enabled" : "option-disabled"
          }`}
          whileHover={{ y: -5 }}>
          <div className="order-option-top">
            <div className="order-option-icon bulk-icon">
              <TrendingUp size={27} />
            </div>

            <span
              className={`order-option-badge ${
                settings.allow_high_quantity ? "enabled" : "disabled"
              }`}>
              {settings.allow_high_quantity ? "Enabled" : "Disabled"}
            </span>
          </div>

          <h3>High Quantity Permission</h3>

          <p className="order-option-description">
            Allow staff to enter product quantities above the maximum standard
            limit of 100 units.
          </p>

          <div className="order-example">
            <span>Maximum Limit</span>
            <strong>100 Units</strong>
          </div>

          <div className="order-option-divider" />

          <div className="order-option-footer">
            <div>
              <strong>Allow High Quantities</strong>
              <span>Enable quantities above 100 units</span>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.allow_high_quantity}
              className={`order-toggle ${
                settings.allow_high_quantity ? "active" : ""
              }`}
              onClick={() => toggleSetting("allow_high_quantity")}
              disabled={saving}>
              <span />
            </button>
          </div>
        </motion.div>
      </div>

      {/* ADMIN INFORMATION */}
      <div className="order-settings-info">
        <CheckCircle2 size={20} />

        <div>
          <strong>Admin Access Control</strong>

          <p>
            These permissions are stored in the SRM database. Staff cannot
            change these settings. Quantity limits must also be validated by the
            backend.
          </p>
        </div>
      </div>

      {/* ACTION BUTTONS */}
      <div className="order-settings-actions">
        <button
          type="button"
          className="order-reset-btn"
          onClick={resetSettings}
          disabled={saving}>
          <RotateCcw size={16} />
          Reset
        </button>

        <button
          type="button"
          className="order-save-btn"
          onClick={saveSettings}
          disabled={saving}>
          <Save size={17} />

          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
}

export default Settings;


