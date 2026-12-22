/**
 * Builds src/lib/weather/stops.json, which maps HRTC stop IDs to coordinates.
 * Usage: node scripts/locate-stops.mjs http://localhost:3000
 *
 * Stops that cannot be placed with confidence are left out, because weather
 * for the wrong village is worse than none.
 */
import { writeFile } from "node:fs/promises";

const app = process.argv[2] ?? "http://localhost:3000";
const STATES = /himachal|punjab|haryana|chandigarh|delhi|uttar|jammu|rajasthan|ladakh/i;
const NOISE = /\b(ISBT|BUS STAND|BUS STOP|BY ?PASS|CHOWK|BORDER|MORE|MOR|CROSSING|RLY|RAILWAY|STATION|HP|PB|HR|UK|UP|JK|SLN|CITY)\b/g;
/** HRTC spelling to GeoNames spelling. */
const ALIASES = {
  JOGINDERNAGAR: "Joginder Nagar", "JOGINDER NAGAR": "Joginder Nagar", DHARAMSHALA: "Dharamsala", DHARMSHALA: "Dharamsala",
  "AMBALA CANT": "Ambala", AMBALA: "Ambala", "PATHANKOT": "Pathankot", "CHAMBA": "Chamba", "MCLEODGANJ": "McLeod Ganj",
  JANJHELI: "Janjehli", "DERA BASSI": "Dera Bassi", "PAONTA SAHIB": "Paonta Sahib", REWALSAR: "Rawalsar", "BAIJNATH": "Baijnath",
  "REKONG PEO": "Reckong Peo", "RECKONG PEO": "Reckong Peo", "SARKAGHAT": "Sarka Ghat", "GHUMARWIN": "Ghumarwin", "KATRA": "Katra",
};

/** Set by hand because the geocoder misses or misplaces them. Checked against terrain elevation. */
const BY_HAND = {
  "KIRATPUR": [31.183, 76.563, "Kiratpur Sahib, Punjab"],
  "MEHATPUR": [31.408, 76.342, "Mehatpur, Himachal Pradesh"],
  "SUJANPUR HP": [31.832, 76.505, "Sujanpur Tira, Himachal Pradesh"],
  "VRINDAVAN": [27.581, 77.697, "Vrindavan, Uttar Pradesh"],
  "KEYLONG": [32.571, 77.032, "Keylong, Himachal Pradesh"],
  "KAZA": [32.227, 78.072, "Kaza, Himachal Pradesh"],
  "KUFRI": [31.098, 77.267, "Kufri, Himachal Pradesh"],
  "KASOL": [32.01, 77.315, "Kasol, Himachal Pradesh"],
  "RECONGPEO": [31.538, 78.271, "Reckong Peo, Himachal Pradesh"],
  "SUNDER NAGAR": [31.533, 76.892, "Sundernagar, Himachal Pradesh"],
  "JOGINDERNAGAR": [31.988, 76.79, "Joginder Nagar, Himachal Pradesh"],
  "BHUNTER": [31.876, 77.148, "Bhuntar, Himachal Pradesh"],
  "ROHTANG PASS": [32.371, 77.247, "Rohtang Pass, Himachal Pradesh"],
  "JAWALAJI": [31.876, 76.32, "Jwalamukhi, Himachal Pradesh"],
  "JWALAJI": [31.876, 76.32, "Jwalamukhi, Himachal Pradesh"],
  "DHARAMPUR SLN": [30.9, 77.02, "Dharampur, Solan, Himachal Pradesh"],
  "BAROG": [30.89, 77.08, "Barog, Himachal Pradesh"],
  "CHOPAL": [30.947, 77.588, "Chopal, Himachal Pradesh"],
  "BHARMOUR": [32.443, 76.533, "Bharmour, Himachal Pradesh"],
  "KATRA": [32.991, 74.932, "Katra, Jammu and Kashmir"],
  "GURGAON": [28.459, 77.027, "Gurugram, Haryana"],
  "NANGAL": [31.387, 76.373, "Nangal, Punjab"],
  "ANANDPUR SAHIB": [31.235, 76.499, "Anandpur Sahib, Punjab"],
  "SOLANGNALA": [32.316, 77.157, "Solang, Himachal Pradesh"],
  "DEHRA": [31.883, 76.217, "Dehra Gopipur, Himachal Pradesh"],
  "JANJHELI": [31.52, 77.219, "Janjehli, Himachal Pradesh"],
  "GAGGAL": [32.165, 76.263, "Gaggal, Himachal Pradesh"],
  "CHITKUL": [31.351, 78.437, "Chitkul, Himachal Pradesh"],
  "KUNIHAR": [31.085, 76.96, "Kunihar, Himachal Pradesh"],
  "SHIMLA OLD BUS STAND": [31.101, 77.168, "Shimla, Himachal Pradesh"],
  "CHANDIGARH AIRPORT": [30.673, 76.788, "Chandigarh Airport"],
  "PINJORE": [30.797, 76.917, "Pinjore, Haryana"],
  "MURTHAL": [29.028, 77.072, "Murthal, Haryana"],
  "DERA BASSI": [30.588, 76.843, "Dera Bassi, Punjab"],
  "HIMACHAL BHAWAN DELHI": [28.626, 77.233, "Delhi"],
  "HIMACHAL BHAWAN CHANDIGARH": [30.73, 76.79, "Chandigarh"],
  "UDAIPUR": [32.727, 76.663, "Udaipur, Lahaul, Himachal Pradesh"],
};

/** The geocoder only knows a different town with this name. */
const SKIP = /^(CHIRGAON|DEVGARH|KOLVI|MULLANPUR|RUDARPUR|CHANDPUR|MEHATPUR.+)$/;

const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/[^A-Z]/g, "");
const km = (a, b) => {
  const r = Math.PI / 180, x = (b.longitude - a.longitude) * r * Math.cos(((a.latitude + b.latitude) / 2) * r), y = (b.latitude - a.latitude) * r;
  return 6371 * Math.hypot(x, y);
};

function choose(results, inHimachal) {
  const near = results.filter((r) => (inHimachal ? /himachal/i : STATES).test(r.admin1 ?? "") && r.feature_code?.startsWith("PPL"));
  const home = near.filter((r) => /himachal/i.test(r.admin1));
  const size = (r) => r.population ?? 0;
  const bySize = (list) => [...list].sort((a, b) => size(b) - size(a));
  const big = bySize(near)[0];
  // A city outside the state beats an unlisted hamlet inside it.
  if (big && size(big) >= 50_000 && size(bySize(home)[0] ?? {}) < 1_000) return clear(bySize(near));
  if (home.length) return clear(bySize(home));
  return big && size(big) >= 5_000 ? clear(bySize(near)) : null;

  function clear([best, ...rest]) {
    const rival = rest.some((r) => km(best, r) > 15 && size(r) * 4 >= size(best));
    return rival ? null : best;
  }
}

async function locate(name) {
  const cleaned = name.split(/[-(,/]/)[0].replace(NOISE, " ").replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
  const firstWord = /ISBT/.test(name) ? cleaned.split(" ")[0] : null;
  const queries = [...new Set([ALIASES[name.trim()], ALIASES[cleaned], cleaned, firstWord].filter((q) => q && q.length > 2))];
  for (const query of queries) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=50&countryCode=IN&name=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Geocoder returned ${res.status} for ${query}`);
    const { results = [] } = await res.json();
    const place = choose(results.filter((r) => fold(r.name) === fold(query)), /\bHP\b/.test(name));
    if (place) return place;
  }
  return null;
}

const stops = await (await fetch(`${app}/api/places`)).json();
const found = {};
const missing = [];
const queue = [...stops];
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let stop = queue.shift(); stop; stop = queue.shift()) {
    if (SKIP.test(stop.name)) {
      missing.push(stop.name);
      continue;
    }
    if (BY_HAND[stop.name]) {
      found[stop.id] = BY_HAND[stop.name];
      continue;
    }
    const place = await locate(stop.name);
    if (place) found[stop.id] = [Number(place.latitude.toFixed(3)), Number(place.longitude.toFixed(3)), `${place.name.normalize("NFD").replace(/\p{M}/gu, "")}, ${place.admin1.replace("National Capital Territory of ", "")}`];
    else missing.push(stop.name);
  }
}));
const rows = Object.keys(found).sort().map((id) => `  ${JSON.stringify(id)}: ${JSON.stringify(found[id])}`);
await writeFile(new URL("../src/lib/weather/stops.json", import.meta.url), `{\n${rows.join(",\n")}\n}\n`);
console.log(`Placed ${rows.length} of ${stops.length} stops.`);
if (process.argv.includes("--missing")) console.log(missing.sort().join(", "));
