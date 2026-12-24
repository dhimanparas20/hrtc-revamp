import { RouteLinks } from "@/components/route-links";
import { JsonLd } from "@/components/seo";
import { ROUTES, type Route } from "@/lib/routes";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import { SEARCH_OPEN } from "@/lib/search-open";
import { T } from "@/components/language";

export const metadata = pageMeta("HRTC bus routes and timings", "HRTC bus timings and fares for popular routes from Shimla, Delhi, Chandigarh, Manali, Dharamshala and other towns.", "/buses");

export default function RoutesPage() {
  const towns = new Map<string, Route[]>();
  for (const r of ROUTES) towns.set(r.fromTown, [...(towns.get(r.fromTown) ?? []), r]);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
      <JsonLd graph={[breadcrumbLd([["Home", "/"], ["Bus routes", "/buses"]])]} />
      <h1 className="text-3xl font-extrabold sm:text-4xl"><T>HRTC bus routes</T></h1>
      <p className="mt-3 max-w-2xl text-lg"><T>{SEARCH_OPEN ? "Timings and fares for popular routes. To see every stop HRTC sells online, use the search on the home page." : "Timings and fares for popular routes."}</T></p>
      {[...towns].map(([town, routes]) => (
        <section key={town} className="mt-9">
          <h2 className="mb-4 text-xl font-bold"><T>{`Buses from ${town}`}</T></h2>
          <RouteLinks routes={routes} />
        </section>
      ))}
    </div>
  );
}
