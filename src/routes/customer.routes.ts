import { Router } from "express";
import {
  getCustomers,
  getCustomerById,
  updateCustomer,
  addCustomerNote,
  deleteCustomer,
} from "../controllers/customer.controller";
import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// All customer routes are restricted to authenticated admin dashboard users
router.get("/", requireAdmin, getCustomers);
router.get("/:id", requireAdmin, getCustomerById);
router.put("/:id", requireAdmin, updateCustomer);
router.post("/:id/notes", requireAdmin, addCustomerNote);
router.delete("/:id", requireAdmin, deleteCustomer);

export default router;
