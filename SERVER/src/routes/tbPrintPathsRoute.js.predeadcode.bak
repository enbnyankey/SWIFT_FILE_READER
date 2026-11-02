import express from "express";
import { pgConnectionConfig } from "../utilities/pgConnectionConfig.js";
import {
  addNewPrintPath,
  getAllPrintPaths,
  getLatestPrintPath
} from "../controllers/tbPrintPathsController.js";
import { getPrintPathForInternalUse } from "../controllers/tbPrintPathsController.js";

const tbPrintPathsRoute = express.Router();

tbPrintPathsRoute.post("/addNewPrintPath", (req, res) => {
  addNewPrintPath(req, res, pgConnectionConfig);
});

tbPrintPathsRoute.get("/getAllPrintPaths", (req, res) => {
  getAllPrintPaths(req, res, pgConnectionConfig);
});

tbPrintPathsRoute.get("/getLatestPrintPath", (req, res) => {
  getLatestPrintPath(req, res, pgConnectionConfig);
});

// tbPrintPathsRoute.get("/getPrintPathForInternalUse", (req, res) => {
//   getPrintPathForInternalUse(req, res, pgConnectionConfig);
// });

tbPrintPathsRoute.get("/getPrintPathForInternalUse",(req, res) => {
  getPrintPathForInternalUse(req, res, pgConnectionConfig);
})

export default tbPrintPathsRoute;