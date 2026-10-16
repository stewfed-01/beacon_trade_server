import { Router } from "express";
import {
  getSolutionsPageData,
  getApplications,
} from "../controllers/application.controller";

const router = Router();

router.get("/solutions-page-data", getSolutionsPageData);
router.get("/", getApplications);

export default router;
