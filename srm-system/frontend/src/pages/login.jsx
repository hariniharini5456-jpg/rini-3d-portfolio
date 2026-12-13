import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import "../styles/login.css";

function Login() {
  const [role, setRole] = useState("admin");
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password) {
      alert("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("https://srm-system-tldk.onrender.com/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: trimmedEmail,
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Login failed");
      }

      if (!data.user || !data.token) {
        throw new Error("Invalid login response from server.");
      }

      // Verify selected role
      if (data.user.role !== role) {
        throw new Error("Selected account type does not match your account.");
      }

      // Clear previous login details
      localStorage.removeItem("procureflow_token");
      localStorage.removeItem("procureflow_role");
      localStorage.removeItem("procureflow_user");

      sessionStorage.removeItem("procureflow_token");
      sessionStorage.removeItem("procureflow_role");
      sessionStorage.removeItem("procureflow_user");

      // Save current user details
      const storage = rememberMe ? localStorage : sessionStorage;

      storage.setItem("procureflow_token", data.token);
      storage.setItem("procureflow_role", data.user.role);
      storage.setItem("procureflow_user", JSON.stringify(data.user));

      console.log("LOGIN DEBUG:", {
        success: data.success,
        hasToken: !!data.token,
        role: data.user.role,
        savedToken: !!storage.getItem("procureflow_token"),
        storageType: rememberMe ? "localStorage" : "sessionStorage",
      });

      // Navigate according to role
      if (data.user.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/staff", { replace: true });
      }
    } catch (error) {
      alert(error.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      {/* LEFT VISUAL SECTION */}
      <motion.div
        className="login-visual"
        initial={{ opacity: 0, x: -50 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.8 }}>
        <div className="visual-content">
          <div className="brand-logo">
            <i className="bi bi-box-seam-fill"></i>
            <span>
              Procure<span className="brand-highlight">Flow</span>
            </span>
          </div>

          <div className="visual-main">
            <span className="welcome-tag">
              <i className="bi bi-stars"></i>
              SMART PROCUREMENT ECOSYSTEM
            </span>

            <h1>
              Smarter Sourcing.
              <br />
              <span>Stronger</span>
              <br />
              Relationships.
            </h1>

            <p>
              Manage suppliers, streamline procurement, and take complete
              control of your purchasing operations with one intelligent
              platform.
            </p>

            <div className="visual-features">
              <div>
                <i className="bi bi-check-circle-fill"></i>
                Supplier Management
              </div>

              <div>
                <i className="bi bi-check-circle-fill"></i>
                Intelligent Procurement
              </div>

              <div>
                <i className="bi bi-check-circle-fill"></i>
                Real-time Order Tracking
              </div>
            </div>
          </div>

          <div className="visual-footer">
            © 2026 ProcureFlow. Enterprise Procurement Platform.
          </div>
        </div>

        <div className="orb orb-one"></div>
        <div className="orb orb-two"></div>
      </motion.div>

      {/* RIGHT LOGIN SECTION */}
      <div className="login-form-section">
        <motion.div
          className="login-card"
          initial={{ opacity: 0, y: 35 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2 }}>
          <div className="mobile-logo">
            <i className="bi bi-box-seam-fill"></i>
            ProcureFlow
          </div>

          <span className="form-subtitle">WELCOME BACK</span>

          <h2>Sign in to your workspace</h2>

          <p className="form-description">
            Select your account type to continue.
          </p>

          {/* ROLE SELECTION */}
          <div className="role-selector">
            <button
              type="button"
              className={role === "admin" ? "role-active" : ""}
              onClick={() => setRole("admin")}>
              <i className="bi bi-shield-lock"></i>
              <span>Administrator</span>
            </button>

            <button
              type="button"
              className={role === "staff" ? "role-active" : ""}
              onClick={() => setRole("staff")}>
              <i className="bi bi-person-workspace"></i>
              <span>Staff Member</span>
            </button>
          </div>

          {/* SELECTED ROLE */}
          <AnimatePresence mode="wait">
            <motion.div
              key={role}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}>
              <div className="selected-role">
                <i
                  className={
                    role === "admin"
                      ? "bi bi-shield-check"
                      : "bi bi-person-check"
                  }></i>

                <div>
                  <strong>
                    {role === "admin" ? "Admin Access" : "Staff Access"}
                  </strong>

                  <small>
                    {role === "admin"
                      ? "Full system administration"
                      : "Procurement operations"}
                  </small>
                </div>
              </div>

              {/* LOGIN FORM */}
              <form onSubmit={handleLogin}>
                <label htmlFor="login-email">Email Address</label>

                <div className="login-input">
                  <i className="bi bi-envelope"></i>

                  <input
                    id="login-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>

                <label htmlFor="login-password">Password</label>

                <div className="login-input">
                  <i className="bi bi-lock"></i>

                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }>
                    <i
                      className={
                        showPassword ? "bi bi-eye-slash" : "bi bi-eye"
                      }></i>
                  </button>
                </div>

                {/* REMEMBER AND FORGOT PASSWORD */}
                <div className="forgot-row">
                  <label className="remember-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    Remember me
                  </label>

                  <button
                    type="button"
                    className="forgot-password"
                    onClick={() =>
                      alert(
                        "Please contact your administrator to reset your password.",
                      )
                    }>
                    Forgot password?
                  </button>
                </div>

                {/* SUBMIT BUTTON */}
                <button
                  className="login-submit"
                  type="submit"
                  disabled={loading}>
                  {loading ? "Opening Workspace..." : "Sign In to Workspace"}

                  <i className="bi bi-arrow-right"></i>
                </button>
              </form>
            </motion.div>
          </AnimatePresence>

          <div className="login-security">
            <i className="bi bi-shield-lock-fill"></i>
            Secure enterprise access
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default Login;





