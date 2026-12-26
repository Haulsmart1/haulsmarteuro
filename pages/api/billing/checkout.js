import { handleBillingCheckout } from "../../../lib/billing/handlers.js";

export default function handler(req, res) {
  return handleBillingCheckout(req, res, process.env);
}
