import { Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/login";
import AdminLayout from "./layouts/adminlayout";
import StaffLayout from "./layouts/stafflayout";

// STAFF MODULES
import StaffOverview from "./pages/staff/Overview";
import StaffSuppliers from "./pages/staff/Suppliers";
import PurchaseRequests from "./pages/staff/PurchaseRequests";
import RFQ from "./pages/staff/RFQ";
import Quotations from "./pages/staff/Quotations";
import StaffOrderTracking from "./pages/staff/OrderTracking";
import PurchaseOrders from "./pages/staff/PurchaseOrders";
import GoodsReceipt from "./pages/staff/GoodsReceipt";
import SupplierInvoice from "./pages/staff/SupplierInvoice";
import InventoryManagement from "./pages/staff/InventoryManagement";
import Payments from "./pages/staff/Payments";
import TransactionHistory from "./pages/staff/TransactionHistory";
import SalesManagement from "./pages/staff/SalesManagement";

// ADMIN MODULES
import Overview from "./pages/admin/overview";
import Suppliers from "./pages/admin/suppliers";
import PurchaseManagement from "./pages/admin/PurchaseManagement";

import StaffManagement from "./pages/admin/StaffManagement";
import Settings from "./pages/admin/settings";
import AdminOrderTracking from "./pages/admin/OrderTracking";
import OrderManagement from "./pages/admin/OrderManagement";

function App() {
  return (
    <Routes>
      <Route path="/" element={<Login />} />

      {/* ADMIN WORKSPACE */}
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Overview />} />
        <Route path="suppliers" element={<Suppliers />} />
        <Route path="purchases" element={<PurchaseManagement />} />
        <Route path="order-tracking" element={<AdminOrderTracking />} />
        <Route path="staff" element={<StaffManagement />} />
        <Route path="settings" element={<Settings />} />
        <Route path="order-management" element={<OrderManagement />} />
      </Route>

      {/* STAFF WORKSPACE */}
      <Route path="/staff" element={<StaffLayout />}>
        <Route index element={<StaffOverview />} />
        <Route path="quotations" element={<Quotations />} />
        <Route path="rfq" element={<RFQ />} />
        <Route path="/staff/inventory" element={<InventoryManagement />} />
        <Route path="grn" element={<GoodsReceipt />} />
        <Route path="suppliers" element={<StaffSuppliers />} />
        <Route path="/staff/sales/orders" element={<SalesManagement />} />
        <Route path="/staff/sales/invoices" element={<SalesManagement />} />

        <Route path="/staff/sales/history" element={<SalesManagement />} />
        <Route path="purchase-orders" element={<PurchaseOrders />} />
        <Route path="tracking" element={<StaffOrderTracking />} />
        <Route path="transactions" element={<TransactionHistory />} />
        <Route path="payments" element={<Payments />} />
        <Route path="supplier-invoice" element={<SupplierInvoice />} />
        <Route path="purchase-requests" element={<PurchaseRequests />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;


