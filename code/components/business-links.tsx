import { ExternalLink, MapPin } from "lucide-react";

// Two quick ways to look at a business (6 Dec, Aarryan): its Google Maps
// listing (reviews, photos, where it is) and its own website.
export function mapsSearchUrl(name: string, city?: string | null): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([name, city].filter(Boolean).join(", "))}`;
}

export function BusinessLinks({ name, city, website, className }: { name: string; city?: string | null; website?: string | null; className?: string }) {
  const pill = "press inline-flex w-fit items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-[13px] font-semibold hover:bg-muted";
  const site = website ? (website.startsWith("http") ? website : `https://${website}`) : null;
  return (
    <div className={className ?? "flex flex-wrap gap-2"}>
      <a href={mapsSearchUrl(name, city)} target="_blank" rel="noopener noreferrer" className={pill}>
        <MapPin className="size-3.5" /> Open in Google Maps
      </a>
      {site && (
        <a href={site} target="_blank" rel="noopener noreferrer" className={pill}>
          <ExternalLink className="size-3.5" /> Visit website
        </a>
      )}
    </div>
  );
}
