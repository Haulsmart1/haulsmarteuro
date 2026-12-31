import { deleteHaulSmartAccount } from "../../../lib/account/deletion.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  const result = await deleteHaulSmartAccount(req);
  return res.status(result.status).json(result.ok ? { ok: true, deleted: true } : { error: result.error });
}
