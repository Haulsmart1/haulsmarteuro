import test from "node:test";
import assert from "node:assert/strict";

const url = process.env.HAULSMART_DATABASE_URL || "";

test("postgres persistence stores a posted load when HAULSMART_DATABASE_URL is set", { skip: !url }, async () => {
  const { query } = await import("../lib/db.js");
  const { insertLoad, listLoads } = await import("../lib/exchange/repository.js");
  const id = `L-PG-${Date.now()}`;
  await insertLoad({
    id,
    region: "uk-eu",
    originCity: "Leeds",
    destCity: "Dover",
    status: "open",
    publicExchange: true,
  }, null);
  const loads = await listLoads("uk-eu", null);
  assert.equal(loads.some((load) => load.id === id), true);
  await query(`DELETE FROM hs_exchange_loads WHERE id = $1`, [id]);
});
