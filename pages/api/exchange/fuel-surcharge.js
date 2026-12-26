import { calculateFuelSurcharge, getAllRegionalBenchmarks, getRegionalBenchmarks, previewRegionalFsc } from "../../../lib/exchange/fuelSurcharge.js";
import { isRegionId } from "../../../lib/exchange/regions.js";
import { specialistSupplementGuidance, suggestMarketRate } from "../../../lib/exchange/pricing.js";

export const config = { api: { bodyParser: { sizeLimit: "64kb" } } };

function regionFrom(value) {
  return isRegionId(value) ? value : "uk-eu";
}

function queryFlag(value) {
  return value != null && String(value) !== "";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const region = regionFrom(req.query.region);
      const benchmarks = req.query.all === "1" || req.query.all === "true"
        ? getAllRegionalBenchmarks()
        : getRegionalBenchmarks(region);
      const wantsCalc = ["vehicleSize", "propulsion", "distanceKm", "distanceMiles", "baseRate", "allInRate", "currentFuelPrice"]
        .some((key) => queryFlag(req.query[key]));
      const calculation = wantsCalc
        ? calculateFuelSurcharge({
          region,
          vehicleSize: req.query.vehicleSize,
          propulsion: req.query.propulsion,
          distanceKm: req.query.distanceKm,
          distanceMiles: req.query.distanceMiles,
          baseRate: req.query.baseRate,
          allInRate: req.query.allInRate,
          currentFuelPrice: req.query.currentFuelPrice,
          baseFuelPrice: req.query.baseFuelPrice,
          fuelConsumption: req.query.fuelConsumption,
          fuelConsumptionUnit: req.query.fuelConsumptionUnit,
          currency: req.query.currency,
        })
        : previewRegionalFsc(region);
      return res.status(200).json({
        ok: true,
        preview: true,
        paywall: false,
        region,
        benchmarks,
        calculation,
        updatedLabel: "Benchmark updated",
      });
    }

    if (req.method === "POST") {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const region = regionFrom(body.region);
      const calculation = calculateFuelSurcharge({ ...body, region });
      const market = suggestMarketRate({ ...body, region, distanceKm: calculation.distanceKm || body.distanceKm || 1 });
      return res.status(200).json({
        ok: true,
        preview: true,
        paywall: false,
        region,
        benchmarks: getRegionalBenchmarks(region),
        calculation,
        greenRate: {
          baseRate: market.baseRate,
          fuelSurcharge: market.fuelSurcharge,
          allInRate: market.allInRate,
          co2SavedKg: market.co2SavedKg,
          propulsion: market.propulsion,
          explanation: market.explanation,
        },
        specialistSupplement: specialistSupplementGuidance({ ...body, region }),
      });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (error) {
    return res.status(400).json({ error: error.message || "Fuel surcharge request failed" });
  }
}
