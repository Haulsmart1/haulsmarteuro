import { handleSquareWebhook } from "../../../lib/billing/handlers.js";

export const config = { api: { bodyParser: false } };

export default function handler(req, res) {
  return handleSquareWebhook(req, res, process.env);
}
