import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { motion } from "framer-motion";

import StaffSidebar from "../pages/staff/StaffSidebar";
import StaffTopbar from "../pages/staff/StaffTopbar";

import "../pages/staff/StaffSidebar.css";
import "../pages/staff/StaffTopbar.css";
import "./stafflayout.css";

function StaffLayout() {
  const location = useLocation();

  return (
    <div className="staff-layout">
      <StaffSidebar />

      <div className="staff-main">
        <StaffTopbar />

        <main className="staff-content">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}>
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}

export default StaffLayout;


