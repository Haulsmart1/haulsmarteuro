import { handleBillingStatus } from "../../../lib/billing/handlers.js";

export default function handler(req, res) {
  return handleBillingStatus(req, res, process.env);
}
