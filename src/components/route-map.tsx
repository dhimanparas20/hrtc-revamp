"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { decodeLine, type RouteMapData } from "@/lib/route-map/plan";
import { useLang } from "./language";

const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>';
const ROUTER = 'Route: <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">FOSSGIS OSRM</a>, <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">fix the map</a>';
const EOX = '<a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024), <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>';
const eox = (layer: string, type: string) => `https://tiles.maps.eox.at/wmts/1.0.0/${layer}_3857/default/g/{z}/{y}/{x}.${type}`;

/** Leaflet touches the window as it loads, so import this with ssr turned off. */
export default function RouteMap({ data, satellite }: { data: RouteMapData; satellite: boolean }) {
  const { t } = useLang();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = box.current!;
    const m = L.map(el, { zoomControl: false, maxZoom: 17, minZoom: 5 });
    map.current = m;
    m.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noreferrer">Leaflet</a>');
    m.attributionControl.addAttribution(ROUTER);
    L.control.zoom({ position: "bottomright", zoomInTitle: t("Zoom in"), zoomOutTitle: t("Zoom out") }).addTo(m);

    const line = data.line ? decodeLine(data.line) : data.stops.map((s) => s.at);
    const dashArray = data.line ? undefined : "2 10";
    L.polyline(line, { className: "route-casing", weight: 9, interactive: false }).addTo(m);
    L.polyline(line, { className: "route-line", weight: 5, dashArray, interactive: false }).addTo(m);
    for (const stop of data.stops) {
      const main = stop.role !== "via" || stop.yours !== undefined;
      const label = document.createElement("span");
      label.textContent = t(stop.name);
      const marker = L.circleMarker(stop.at, { className: main ? "route-stop route-stop-main" : "route-stop", radius: main ? 8 : 6, weight: 3 })
        .bindTooltip(label, { permanent: main, direction: "top", offset: [0, -8], className: "route-label" })
        .addTo(m);
      // A tap has no hover, so it opens the name itself.
      if (!main) marker.on("click", () => marker.openTooltip());
    }

    // The dialog may still be opening, and Leaflet needs its final size to fit the route.
    let fitted = false;
    const bounds = L.latLngBounds([...line, ...data.stops.map((s) => s.at)]);
    const observer = new ResizeObserver(() => {
      if (!el.clientHeight) return;
      m.invalidateSize({ animate: false });
      if (!fitted) m.fitBounds(bounds, { paddingTopLeft: [36, 104], paddingBottomRight: [36, 36], animate: false });
      fitted = true;
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, [data, t]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const layers = satellite
      ? [
        // The pictures show 10 metres a pixel, so closer zooms only enlarge them.
        L.tileLayer(eox("s2cloudless-2024", "jpg"), { maxNativeZoom: 14, maxZoom: 17, attribution: EOX }),
        L.tileLayer(eox("overlay_bright", "png"), { maxNativeZoom: 14, maxZoom: 17, attribution: `Overlay: ${OSM}` }),
      ]
      : [L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 17, attribution: OSM })];
    layers.forEach((layer) => layer.addTo(m));
    return () => layers.forEach((layer) => layer.remove());
  }, [satellite, data, t]);

  return <div ref={box} role="region" aria-label={t("Route map")} className="route-map isolate size-full" />;
}
