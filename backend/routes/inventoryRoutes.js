const express = require("express");
const router = express.Router();

const inventoryController = require("../controllers/inventoryController");

// INVENTORY DASHBOARD
router.get("/dashboard", inventoryController.getInventoryDashboard);

// ITEM MASTER
router.get("/items", inventoryController.getInventoryItems);
router.post("/items", inventoryController.createInventoryItem);
router.put("/items/:id", inventoryController.updateInventoryItem);
router.delete("/items/:id", inventoryController.deleteInventoryItem);

// WAREHOUSES
router.get("/warehouses", inventoryController.getWarehouses);
router.post("/warehouses", inventoryController.createWarehouse);

// STOCK
router.get("/stock", inventoryController.getInventoryStock);

// STOCK ADJUSTMENT
router.post("/stock/adjust", inventoryController.adjustStock);

// STOCK TRANSFER
router.post("/stock/transfer", inventoryController.transferStock);

// STOCK MOVEMENTS
router.get("/movements", inventoryController.getStockMovements);

module.exports = router;
