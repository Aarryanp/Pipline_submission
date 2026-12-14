"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin, Route, Store } from "lucide-react";
import type { LeadCard, Stage } from "@/lib/types";
import type { Pin } from "@/lib/maps-pins";

// Clients on a map (6 Dec): one pin per business, coloured by stage (amber =
// draft to approve, green = replied, grey = the rest). Clicking a pin opens
// that business on the right, and picking one in the list glides the map to
// it. Google Maps JavaScript API, loaded only when this view is opened, with
// a quiet black-and-white style that follows Pipline's light/dark theme.
// Needs NEXT_PUBLIC_GOOGLE_MAPS_KEY; without it a short note shows instead.
// The server hands the key over on each visit (not baked in at build time),
// so adding or changing it in Vercel works without a new build.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type G = any;
declare global {
  interface Window {
    google?: G;
    __pipMapsReady?: () => void;
  }
}

let loading: Promise<G> | null = null;
function loadMaps(KEY: string): Promise<G> {
  if (window.google?.maps?.Map) return Promise.resolve(window.google);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    window.__pipMapsReady = () => resolve(window.google);
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY ?? "")}&v=weekly&loading=async&callback=__pipMapsReady`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error("Google Maps didn't load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const COLOR: Partial<Record<Stage, string>> = { needs_approval: "#d08a1e", replied: "#2d7a4e" };
const pinIcon = (g: G, stage: Stage, on: boolean, dark: boolean) => {
  const fill = COLOR[stage] ?? (dark ? "#9a9ca3" : "#5f6570");
  const ring = dark ? "#0f1012" : "#ffffff";
  const r = on ? 11 : 7;
  const size = r * 2 + 8;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${fill}" stroke="${on ? (dark ? "#efeeea" : "#161616") : ring}" stroke-width="${on ? 3 : 2.5}"/></svg>`;
  return { url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`, scaledSize: new g.maps.Size(size, size), anchor: new g.maps.Point(size / 2, size / 2) };
};

const isDark = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "dark";

// Greyscale map, few labels, so the coloured pins carry the meaning.
const style = (dark: boolean) => [
  { elementType: "geometry", stylers: [{ color: dark ? "#1a1b1e" : "#f4f4f2" }] },
  { elementType: "labels.text.fill", stylers: [{ color: dark ? "#8b8d93" : "#6b6f78" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: dark ? "#1a1b1e" : "#f4f4f2" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: dark ? "#2a2b2f" : "#ffffff" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: dark ? "#34353a" : "#e6e6e2" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: dark ? "#0c0d0f" : "#dfe3e8" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
];

// The locate button, like Google Maps, one step per tap:
// 1. where you are (blue dot), 2. the route from you to the picked business
// with its distance and time, 3. back on the business. Then round again.
type Locate = "off" | "me" | "route" | "business";

export function ClientsMap({ leads, pins, pickedKey, onPick, mapsKey: KEY, className, hideCount, fitPadding }: { leads: LeadCard[]; pins: Record<string, Pin>; pickedKey?: string; onPick: (key: string) => void; mapsKey?: string; className?: string; hideCount?: boolean; fitPadding?: number | { top: number; bottom: number; left: number; right: number } }) {
  const me = useRef<{ lat: number; lng: number } | null>(null);
  const meDot = useRef<G>(null);
  const routeLine = useRef<G>(null);
  const [locate, setLocate] = useState<Locate>("off");
  const [trip, setTrip] = useState<string | null>(null);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  // Which business the route was drawn to: picking another one starts over at "where am I".
  const [routeFor, setRouteFor] = useState<string | null>(null);
  const routeStale = locate !== "off" && locate !== "me" && routeFor !== pickedKey;
  const step: Locate = routeStale ? "me" : locate;
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<G>(null);
  const markers = useRef(new Map<string, G>());
  const [state, setState] = useState<"loading" | "ready" | "failed">(KEY ? "loading" : "failed");
  const [dark, setDark] = useState(isDark);
  const shown = leads.filter((l) => pins[l.key]);

  // Follow the light/dark switch.
  useEffect(() => {
    const watch = new MutationObserver(() => setDark(isDark()));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (!KEY || !box.current) return;
    let gone = false;
    loadMaps(KEY)
      .then((g) => {
        if (gone || !box.current) return;
        map.current = new g.maps.Map(box.current, {
          center: { lat: 21.1458, lng: 79.0882 },
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: { position: g.maps.ControlPosition.RIGHT_TOP },
          gestureHandling: "cooperative",
          clickableIcons: false,
          backgroundColor: isDark() ? "#0f1012" : "#f4f4f2",
          styles: style(isDark()),
        });
        setState("ready");
      })
      .catch(() => !gone && setState("failed"));
    return () => {
      gone = true;
    };
  }, [KEY]);

  useEffect(() => {
    map.current?.setOptions({ styles: style(dark), backgroundColor: dark ? "#0f1012" : "#f4f4f2" });
  }, [dark, state]);

  // Pins: add new ones, drop ones no longer in the list, then fit them all in.
  const keys = shown.map((l) => l.key).join(",");
  useEffect(() => {
    const g = window.google;
    if (state !== "ready" || !g || !map.current) return;
    const now = new Set(shown.map((l) => l.key));
    for (const [k, m] of markers.current)
      if (!now.has(k)) {
        m.setMap(null);
        markers.current.delete(k);
      }
    const bounds = new g.maps.LatLngBounds();
    // Fit the map to the main group of pins: a business whose address was
    // placed far away (another country) would zoom the map out to the world.
    const near = nearGroup(shown.map((l) => pins[l.key]));
    for (const l of shown) {
      const p = pins[l.key];
      if (near.has(p)) bounds.extend(p);
      if (!markers.current.has(l.key)) {
        const m = new g.maps.Marker({ position: p, map: map.current, title: l.companyName, icon: pinIcon(g, l.stage, false, dark), optimized: true });
        m.addListener("click", () => onPick(l.key));
        markers.current.set(l.key, m);
      }
    }
    if (shown.length === 1) {
      map.current.setCenter(pins[shown[0].key]);
      map.current.setZoom(15);
    } else if (shown.length > 1) map.current.fitBounds(bounds, fitPadding ?? 48);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, keys]);

  // The picked business: a bigger pin on top, and the map glides to it.
  useEffect(() => {
    const g = window.google;
    if (state !== "ready" || !g) return;
    for (const l of shown) {
      const m = markers.current.get(l.key);
      if (!m) continue;
      const on = l.key === pickedKey;
      m.setIcon(pinIcon(g, l.stage, on, dark));
      m.setZIndex(on ? 1000 : undefined);
    }
    // Swiping to a card: the map glides to it and zooms in to street level.
    if (pickedKey && pins[pickedKey] && map.current) {
      map.current.panTo(pins[pickedKey]);
      if ((map.current.getZoom() ?? 0) < 14) map.current.setZoom(15);
    }
    // A new business: take the old route off the map.
    if (routeLine.current) {
      routeLine.current.setMap?.(null);
      routeLine.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, pickedKey, dark, keys]);

  function clearRoute() {
    routeLine.current?.setMap?.(null);
    routeLine.current?.setDirections?.({ routes: [] });
    routeLine.current = null;
    setTrip(null);
  }

  function findMe(): Promise<{ lat: number; lng: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("This browser can't share its location."));
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        (e) => reject(new Error(e.code === 1 ? "Allow location for this site to see where you are." : "Couldn't find where you are.")),
        { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
      );
    });
  }

  async function nextLocate() {
    const g = window.google;
    if (!g || !map.current) return;
    setLocMsg(null);
    const target = pickedKey ? pins[pickedKey] : undefined;
    // Tap 1 (and after tap 3): where am I?
    if (step === "off" || step === "business" || !target) {
      clearRoute();
      try {
        const at = await findMe();
        me.current = at;
        if (!meDot.current)
          meDot.current = new g.maps.Marker({ map: map.current, position: at, zIndex: 2000, clickable: false, icon: { path: g.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#1a73e8", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 } });
        else meDot.current.setPosition(at);
        map.current.panTo(at);
        if (map.current.getZoom() < 13) map.current.setZoom(14);
        setLocate("me");
        if (!target) setLocMsg("Pick a business to see the way there.");
      } catch (e) {
        setLocMsg(e instanceof Error ? e.message : "Couldn't find where you are.");
      }
      return;
    }
    // Tap 2: the way from me to the business, with distance and time.
    if (step === "me" && me.current) {
      clearRoute();
      const from = me.current;
      const show = (text: string) => setTrip(text);
      const fit = () => {
        const b = new g.maps.LatLngBounds();
        b.extend(from);
        b.extend(target);
        map.current.fitBounds(b, 70);
      };
      try {
        const svc = new g.maps.DirectionsService();
        const res = await svc.route({ origin: from, destination: target, travelMode: g.maps.TravelMode.DRIVING });
        const leg = res.routes?.[0]?.legs?.[0];
        const r = new g.maps.DirectionsRenderer({ map: map.current, suppressMarkers: true, preserveViewport: true, polylineOptions: { strokeColor: dark ? "#efeeea" : "#161616", strokeWeight: 5, strokeOpacity: 0.85 } });
        r.setDirections(res);
        routeLine.current = r;
        show(leg ? `${leg.distance?.text ?? ""} · ${leg.duration?.text ?? ""} by road` : "Route shown");
      } catch {
        // Older Directions API not on for this key: try the newer Routes API.
        try {
          const { Route } = await g.maps.importLibrary("routes");
          const out = await Route.computeRoutes({ origin: from, destination: target, travelMode: "DRIVING", fields: ["path", "distanceMeters", "durationMillis"] });
          const r = out?.routes?.[0];
          if (!r?.path?.length) throw new Error("no route");
          routeLine.current = new g.maps.Polyline({ map: map.current, path: r.path, strokeColor: dark ? "#efeeea" : "#161616", strokeWeight: 5, strokeOpacity: 0.85 });
          const km = (r.distanceMeters ?? 0) / 1000;
          const mins = Math.round((r.durationMillis ?? 0) / 60000);
          show(`${km < 10 ? km.toFixed(1) : Math.round(km)} km · ${mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${mins % 60} min`} by road`);
          fit();
          setRouteFor(pickedKey ?? null);
          setLocate("route");
          return;
        } catch {
          // fall through to the straight line
        }
        // Neither switched on for this key: a straight line and the distance.
        const km = distanceKm(from, target);
        routeLine.current = new g.maps.Polyline({ map: map.current, path: [from, target], geodesic: true, strokeOpacity: 0, icons: [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 0.9, strokeColor: dark ? "#efeeea" : "#161616", scale: 3 }, offset: "0", repeat: "14px" }] });
        show(`${km < 10 ? km.toFixed(1) : Math.round(km)} km away in a straight line`);
      }
      fit();
      setRouteFor(pickedKey ?? null);
      setLocate("route");
      return;
    }
    // Tap 3: back on the business.
    map.current.panTo(target);
    map.current.setZoom(16);
    setLocate("business");
  }

  return (
    <div className={className ?? "relative h-[420px] lg:sticky lg:top-20 lg:h-[640px]"}>
      <div ref={box} className={state === "ready" ? "pp-swap absolute inset-0" : "absolute inset-0 opacity-0"} />
      {state === "loading" && <div className="absolute inset-0 animate-pulse bg-muted" />}
      {state === "failed" && (
        <Note>
          {KEY ? "The map didn't load. Check the connection and try again." : "The map needs a Google Maps key (NEXT_PUBLIC_GOOGLE_MAPS_KEY) in Vercel."}
        </Note>
      )}
      {state === "ready" && shown.length === 0 && <Note>No map spots for these businesses yet. They appear as Google Maps finds them.</Note>}
      {state === "ready" && (
        // Under the zoom buttons (top right), so nothing covers them.
        <div className="absolute top-[104px] right-[10px] flex flex-row-reverse items-start gap-2">
          {(locMsg || (trip && !routeStale)) && <p className="pp-swap rounded-full border border-border bg-card/95 px-3 py-1 text-xs font-semibold shadow-sm backdrop-blur">{locMsg ?? trip}</p>}
          <button
            type="button"
            onClick={nextLocate}
            aria-label={step === "off" || step === "business" ? "Show where I am" : step === "me" ? "Route to this business" : "Back to the business"}
            title={step === "off" || step === "business" ? "Show where I am" : step === "me" ? "Route to this business" : "Back to the business"}
            className="press flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-colors hover:bg-muted"
          >
            {step === "off" || step === "business" ? <LocateFixed className="size-5" /> : step === "me" ? <Route className="size-5" /> : <Store className="size-5" />}
          </button>
        </div>
      )}
      {state === "ready" && !hideCount && shown.length > 0 && shown.length < leads.length && (
        <p className="absolute bottom-3 left-3 rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-semibold text-muted-foreground backdrop-blur">
          {shown.length} of {leads.length} on the map
        </p>
      )}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
      <MapPin className="size-6 text-muted-foreground" />
      <p className="max-w-xs text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// The pins within about 60 km of the middle of them all (the middle is the
// median, so a few far-off pins don't move it).
function nearGroup(points: { lat: number; lng: number }[]): Set<{ lat: number; lng: number }> {
  if (points.length < 3) return new Set(points);
  const mid = (xs: number[]) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  const lat = mid(points.map((p) => p.lat));
  const lng = mid(points.map((p) => p.lng));
  const near = points.filter((p) => Math.abs(p.lat - lat) < 0.55 && Math.abs(p.lng - lng) < 0.55);
  return new Set(near.length ? near : points);
}
