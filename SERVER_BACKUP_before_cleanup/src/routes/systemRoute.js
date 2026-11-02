import express from "express";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import { getSystemStatus } from "../controllers/systemController.js";

const systemRoute = express.Router();

systemRoute.get("/getSystemStatus", (req, res) => {
  getSystemStatus(req, res, pgConnectionConfig);
});

export default systemRoute;
