import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CATEGORIES, LEVELS } from "@/lib/alerts/types";
import { KINDS } from "@/lib/feedback/types";
import { HINDI } from "@/lib/i18n/hindi";
import { toHindi } from "@/lib/i18n/translate";
import { toHour12 } from "@/lib/dates";
import { FAQS } from "@/lib/seo";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name === "admin" || e.name === "api" ? [] : e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []);
const known = new Set(Object.keys(HINDI).map((k) => k.toLowerCase()));
const missing = (texts: string[]) => [...new Set(texts)].filter((x) => /[a-z]/i.test(x) && !known.has(x.trim().toLowerCase()) && toHindi(x) === x);

describe("Hindi", () => {
  it("has every text marked for translation", () => {
    const texts = [...files("src/components"), ...files("src/app")].flatMap((f) => {
      const s = readFileSync(f, "utf8");
      return [
        ...[...s.matchAll(/(?<![\w.])t\(("(?:[^"\\]|\\.)*")\)/g)].map((m) => JSON.parse(m[1]!) as string),
        ...[...s.matchAll(/<T>([^<{]+)<\/T>/g)].map((m) => m[1]!),
        ...[...s.matchAll(/<T>\{("(?:[^"\\]|\\.)*")\}<\/T>/g)].map((m) => JSON.parse(m[1]!) as string),
        ...[...s.matchAll(/\b(?:label|hint|title|placeholder|text)="([A-Z][^"]+)"/g)].map((m) => m[1]!),
      ];
    });
    expect(texts.length).toBeGreaterThan(200);
    expect(missing(texts)).toEqual([]);
  });

  it("has every label and question", () => {
    expect(missing([...Object.values(CATEGORIES), ...Object.values(LEVELS), ...Object.values(KINDS)].map((x) => x.label))).toEqual([]);
    expect(missing(FAQS.flat())).toEqual([]);
  });

  it("fills values into sentences", () => {
    expect(toHindi("SHIMLA ISBT TUTIKANDI to SOLAN")).toBe("शिमला बस अड्डा टूटीकंडी से सोलन");
    expect(toHindi("Showing 20 of 45")).toBe("45 में से 20 दिख रही हैं");
    expect(toHindi("Fri, 25 Dec")).toBe("शुक्र, 25 दिसंबर");
    expect(toHindi("5h 30m")).toBe("5 घं 30 मि");
    expect(toHindi("Weather on Fri, 25 Dec")).toBe("शुक्र, 25 दिसंबर का मौसम");
  });

  it("leaves unknown names in English", () => {
    expect(toHindi("ZZYZX")).toBe("ZZYZX");
    expect(toHindi("SOLAN ZZYZX")).toBe("SOLAN ZZYZX");
  });

  it("names the part of the day", () => {
    expect(["04:50", "13:05", "16:50", "21:00", "00:15"].map((x) => toHour12(x, true))).toEqual(["4:50 सुबह", "1:05 दोपहर", "4:50 शाम", "9:00 रात", "12:15 रात"]);
  });
});
