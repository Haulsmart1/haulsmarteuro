import { getRegion } from "./regions.js";
import { routeDistanceKm } from "./geo.js";
import { suggestMarketRate } from "./pricing.js";
import { trustRiskScore } from "./matching.js";
import { demoQualifiedProfile } from "./qualification.js";

const HOURS = 3600000;

function aged(hoursAgo) {
  return new Date(Date.parse("2026-12-26T14:00:00Z") - hoursAgo * HOURS).toISOString();
}

const DATA = {
  "uk-eu": {
    loads: [
      load("L-ITPL", "uk-eu", "IT", "36061", "Bassano del Grappa", "PL", "03-044", "Warsaw", "semi-trailer", "curtainsider", 4, 1180, true, 0.4),
      load("L-GBNL", "uk-eu", "GB", "M17", "Manchester", "NL", "3011", "Rotterdam", "semi-trailer", "reefer", 18, 980, false, 2.2),
      load("L-FRDE", "uk-eu", "FR", "59000", "Lille", "DE", "50667", "Cologne", "solo", "box", 8, 1450, false, 5.5),
      load("L-ESIT", "uk-eu", "ES", "08001", "Barcelona", "IT", "20121", "Milan", "van", "van", 1.2, 620, false, 0.8),
    ],
    carriers: [
      carrier("C-NORD", "Nordic Line Haulage", "PL", "80-001", "Gdansk", "semi-trailer", "curtainsider", ["ADR"], 4.7, 28, 32, 0, "hvo"),
      carrier("C-ALP", "Alpine Reefer GmbH", "DE", "80331", "Munich", "semi-trailer", "reefer", ["ADR", "TAPA-TSR-1"], 4.5, 41, 28, 1),
      carrier("C-VAN", "Benelux Dedicated Vans", "NL", "3011", "Rotterdam", "van", "van", [], 4.2, 16, 21, 0),
    ],
  },
  us: {
    loads: [
      load("L-TXIL", "us", "US", "75201", "Dallas", "US", "60601", "Chicago", "dry-van-53", "dry-van", 18, 2400, false, 0.6),
      load("L-CAWA", "us", "US", "90012", "Los Angeles", "US", "98101", "Seattle", "reefer-53", "reefer", 16, 3100, false, 3.1),
      load("L-GANJ", "us", "US", "30303", "Atlanta", "US", "07030", "Hoboken", "flatbed", "flatbed", 20, 2800, true, 6),
    ],
    carriers: [
      carrier("C-LONE", "Lone Star Dedicated", "US", "75201", "Dallas", "dry-van-53", "dry-van", ["DOT", "MC"], 4.6, 36, 18, 0),
      carrier("C-PNW", "Pacific Reefer LLC", "US", "98101", "Seattle", "reefer-53", "reefer", ["DOT", "MC", "HAZMAT"], 4.4, 22, 24, 1),
    ],
  },
  asia: {
    loads: [
      load("L-SGMY", "asia", "SG", "018956", "Singapore", "MY", "50000", "Kuala Lumpur", "cross-border", "wing-van", 12, 980, false, 1.1),
      load("L-JPCN", "asia", "JP", "100-0001", "Tokyo", "CN", "200000", "Shanghai", "container-40hc", "container", 22, 2100, true, 4.4),
      load("L-AEIN", "asia", "AE", "00000", "Dubai", "IN", "400001", "Mumbai", "container-20", "container", 14, 1600, false, 0.3),
    ],
    carriers: [
      carrier("C-ASEAN", "ASEAN Crossborder Logistics", "MY", "50000", "Kuala Lumpur", "cross-border", "wing-van", ["IMDG"], 4.5, 30, 27, 0),
      carrier("C-GULF", "Gulf Port Drayage", "AE", "00000", "Dubai", "container-40hc", "container", ["IMDG"], 4.3, 19, 33, 0),
    ],
  },
  au: {
    loads: [
      load("L-NSWVIC", "au", "AU", "2000", "Sydney", "AU", "3000", "Melbourne", "b-double", "b-double", 32, 4200, false, 0.5),
      load("L-QLDSA", "au", "AU", "4000", "Brisbane", "AU", "5000", "Adelaide", "semi-trailer", "reefer", 22, 5100, false, 2.8),
      load("L-WANSW", "au", "AU", "6000", "Perth", "AU", "2000", "Sydney", "road-train-double", "road-train", 48, 9800, true, 7),
    ],
    carriers: [
      carrier("C-EAST", "East Coast B-Double Co", "AU", "2000", "Sydney", "b-double", "b-double", ["NHVR", "CoR"], 4.8, 44, 14, 0),
      carrier("C-OUTB", "Outback Road Train", "AU", "5000", "Adelaide", "road-train-double", "road-train", ["NHVR", "ADG"], 4.1, 26, 29, 1),
    ],
  },
};

function load(id, region, oc, op, ocity, dc, dp, dcity, vehicleSize, bodyType, weightT, _ignored, adr, ageH) {
  const distanceKm = routeDistanceKm([
    { country: oc, postcode: op, city: ocity },
    { country: dc, postcode: dp, city: dcity },
  ]) || 400;
  const propulsion = id.endsWith("GBNL") || id.endsWith("CAWA") ? "hvo" : id.endsWith("ESIT") ? "ev" : "diesel";
  const rate = suggestMarketRate({ region, distanceKm, vehicleSize, adr, adrClass: adr ? "9" : "", reefer: String(bodyType).includes("reefer"), weightT, crossBorder: oc !== dc, propulsion, bodyType });
  const regionCfg = getRegion(region);
  return {
    id,
    region,
    originCountry: oc,
    originPostcode: op,
    originCity: ocity,
    destCountry: dc,
    destPostcode: dp,
    destCity: dcity,
    vehicleSize,
    bodyType,
    propulsion,
    weightT,
    distanceKm,
    adr,
    adrClass: adr ? "9" : "",
    fuelSurchargeAmount: rate.fuelSurcharge,
    fuelSurchargePct: rate.fscPercent,
    co2SavedKg: rate.co2SavedKg,
    allInRate: rate.allInRate,
    freightType: "FTL",
    price: rate.allInRate,
    baseRate: rate.baseRate,
    currency: regionCfg.defaultCurrency,
    paymentDays: 30,
    ratingMin: 4,
    negotiable: true,
    allowCounterOffers: true,
    publicExchange: true,
    watched: id.endsWith("ITPL") || id.endsWith("TXIL") || id.endsWith("SGMY") || id.endsWith("NSWVIC"),
    status: "open",
    createdAt: aged(ageH),
    loadingDate: "2027-01-07",
    un: adr ? (region === "us" ? "UN1203" : "UN3480") : "",
  };
}

function carrier(id, name, country, postcode, city, vehicleSize, bodyType, certificates, rating, tenureMonths, avgPaymentDays, disputes, propulsion = "diesel") {
  const trust = trustRiskScore({ rating, tenureMonths, avgPaymentDays, disputes, certificates });
  return {
    id, name, country, basePostcode: postcode, baseCity: city, vehicleSize, bodyType, certificates, propulsion,
    rating, tenureMonths, avgPaymentDays, disputes, trustScore: trust.score, paymentScore: Math.max(40, 100 - avgPaymentDays),
    trust,
  };
}

/** @param {string} regionId */
export function seedWorkspace(regionId) {
  const region = getRegion(regionId);
  const pack = DATA[region.id];
  const loads = pack.loads;
  const carriers = pack.carriers;
  return {
    region: region.id,
    loads,
    carriers,
    vehicleOffers: carriers.map((c, i) => ({
      id: `V-${c.id}`,
      region: region.id,
      carrierId: c.id,
      carrierName: c.name,
      vehicleSize: c.vehicleSize,
      bodyType: c.bodyType,
      propulsion: c.propulsion || "diesel",
      capacityT: region.id === "us" ? 20 : 24,
      ldm: 13.6,
      originCity: c.baseCity,
      destCity: loads[i % loads.length].destCity,
      destCountry: loads[i % loads.length].destCountry,
      destPostcode: loads[i % loads.length].destPostcode,
      availableFrom: "2027-01-06",
      ratePerDistance: region.id === "us" ? 2.3 : 1.4,
      currency: region.defaultCurrency,
      archived: false,
    })),
    orders: [
      {
        id: "ORD-1001",
        region: region.id,
        loadId: loads[0].id,
        direction: "sent",
        carrierName: carriers[0].name,
        status: "in-transit",
        price: loads[0].price,
        currency: loads[0].currency,
        localTz: region.id === "us" ? "America/Chicago" : region.id === "au" ? "Australia/Sydney" : region.id === "asia" ? "Asia/Singapore" : "Europe/Warsaw",
        userTz: "Europe/London",
        documents: ["CMR/BOL", "POD pending"],
        milestones: ["confirmed", "assigned", "en_route", "arrived_collection", "loaded"],
      },
    ],
    transports: [
      {
        id: "TR-1",
        region: region.id,
        scope: "supervised",
        loadId: loads[0].id,
        vehicleReg: region.id === "us" ? "TX-4821" : region.id === "au" ? "NSW-BD22" : region.id === "asia" ? "SG-4412" : "WX 4821K",
        driver: "A. Novak",
        reference: loads[0].id,
        eta: "2027-01-08T16:40:00Z",
        nextOp: "Unload",
        delayMin: 18,
        lat: 50.1,
        lon: 14.4,
        status: "loaded",
      },
    ],
    assignments: [
      {
        id: "ASG-1",
        region: region.id,
        orderId: "ORD-1001",
        loadId: loads[0].id,
        transportId: "TR-1",
        driver: "A. Novak",
        vehicleReg: region.id === "us" ? "TX-4821" : region.id === "au" ? "NSW-BD22" : region.id === "asia" ? "SG-4412" : "WX 4821K",
        vehicleId: "FV-1",
        driverId: "DR-1",
        status: "loaded",
        eta: "2027-01-08T16:40:00Z",
        stops: [
          {
            type: "loading",
            city: loads[0].originCity,
            country: loads[0].originCountry,
            postcode: loads[0].originPostcode,
            window: `${loads[0].loadingDate} 08:00`,
          },
          {
            type: "unloading",
            city: loads[0].destCity,
            country: loads[0].destCountry,
            postcode: loads[0].destPostcode,
            window: "2027-01-08 16:00",
          },
        ],
      },
    ],
    notificationPrefs: {
      matchingLoads: true,
      counterOffers: true,
      acceptedOffers: true,
      deliveryAlerts: true,
    },
    contractors: carriers.map((c) => ({
      ...c,
      tags: c.certificates,
      preferred: c.trustScore >= 80,
      suspended: false,
      references: 12,
    })),
    lanes: [
      {
        id: "LANE-1",
        region: region.id,
        origin: `${loads[0].originCity}`,
        destination: `${loads[0].destCity}`,
        autoAccept: true,
        maxPrice: loads[0].price,
        currency: loads[0].currency,
      },
    ],
    threads: [
      {
        id: "TH-1",
        region: region.id,
        loadId: loads[0].id,
        counterparty: carriers[0].name,
        language: region.languages[1] || "en",
        messages: [
          { id: "m1", from: "system", text: `Offer ${loads[0].id} published on the ${region.label} exchange.`, at: aged(1) },
          { id: "m2", from: carriers[0].name, text: "We can cover this lane. Please confirm rate and loading window.", at: aged(0.6) },
        ],
      },
    ],
    counterOffers: [
      {
        id: "CO-1",
        region: region.id,
        loadId: loads[0].id,
        carrierId: carriers[0].id,
        carrierName: carriers[0].name,
        trustScore: carriers[0].trustScore,
        price: Math.round(loads[0].price * 1.04),
        currency: loads[0].currency,
        priceMode: "haulage",
        validUntil: "2026-12-27T18:00:00Z",
        note: "ADR/HAZMAT/ADG kit confirmed",
        status: "open",
        rateInclusions: {
          allInclusive: true,
          tollsIncluded: true,
          ferriesIncluded: true,
          customsPortIncluded: true,
          waitingTimeIncluded: true,
          inclusionsNote: "",
          declared: true,
        },
      },
    ],
    documents: [],
    carrierQualifications: demoQualifiedProfile(),
    fleet: carriers.map((c) => ({
      id: `FL-${c.id}`,
      registration: c.id,
      type: c.vehicleSize,
      telematics: true,
      available: true,
    })),
    fleetVehicles: [
      {
        id: "FV-1",
        registration: region.id === "us" ? "TX-4821" : region.id === "au" ? "NSW-BD22" : region.id === "asia" ? "SG-4412" : "WX 4821K",
        bodyType: loads[0].bodyType,
        vehicleSize: loads[0].vehicleSize,
        propulsion: loads[0].propulsion || "diesel",
        region: region.id,
        active: true,
        telematics: true,
      },
      {
        id: "FV-2",
        registration: region.id === "us" ? "TX-1190" : region.id === "au" ? "VIC-SM18" : region.id === "asia" ? "MY-2201" : "KR 19 HGV",
        bodyType: carriers[0].bodyType,
        vehicleSize: carriers[0].vehicleSize,
        propulsion: carriers[0].propulsion || "hvo",
        region: region.id,
        active: true,
        telematics: true,
      },
    ],
    drivers: [
      {
        id: "DR-1",
        fullName: "A. Novak",
        phone: "+44 7700 900123",
        email: "novak@carrier.test",
        licenceType: region.id === "us" ? "CDL" : "HGV",
        licenceNumber: region.id === "us" ? "CDL-44821" : "HGV-44821",
        adrClasses: ["2", "3", "8", "9"],
        adrClass1: false,
        adrClass7: false,
        operatorLicence: true,
        internationalLicence: true,
        region: region.id,
        active: true,
      },
      {
        id: "DR-2",
        fullName: "Sam Reid",
        phone: "+44 7700 900456",
        email: "reid@carrier.test",
        licenceType: region.id === "us" ? "CDL" : "HGV",
        licenceNumber: region.id === "us" ? "CDL-11002" : "HGV-11002",
        adrClasses: ["3", "9"],
        operatorLicence: true,
        internationalLicence: true,
        region: region.id,
        active: true,
      },
    ],
    vehicleDriverLinks: [
      { vehicleId: "FV-1", driverId: "DR-1", primary: true },
      { vehicleId: "FV-1", driverId: "DR-2", primary: false },
      { vehicleId: "FV-2", driverId: "DR-2", primary: true },
    ],
    invoices: [],
    epods: [],
    ratings: { d30: { 5: 18, 4: 9, 3: 2, 2: 1, 1: 0 }, unrated: 3 },
    fx: region.id === "uk-eu" ? { EURGBP: 0.862, EURPLN: 4.28 } : region.id === "asia" ? { USDSGD: 1.34, USDJPY: 151.2 } : {},
  };
}
