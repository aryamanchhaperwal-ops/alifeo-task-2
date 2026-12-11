import { Link } from 'react-router-dom';
import { MapPin, Users } from '@phosphor-icons/react';
import { VenueSummary } from '../../types';
import { FACILITY_LABELS, PRICING_MODEL_LABELS, formatCurrency, resolveMediaUrl } from '../../lib/format';

export function VenueCard({ venue }: { venue: VenueSummary }) {
  const imageUrl = resolveMediaUrl(venue.coverPhoto?.url);
  const topFacilities = venue.facilities.slice(0, 3);

  return (
    <Link
      to={`/venues/${venue.slug || venue.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#EAEAEA] bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_6px_20px_rgba(0,0,0,0.04)]"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F3F2EE]">
        <img
          src={imageUrl}
          alt={venue.coverPhoto?.caption || venue.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        {venue.venueType && (
          <span className="absolute left-3 top-3 rounded-md border border-black/10 bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#111111] backdrop-blur-xs">
            {venue.venueType.name}
          </span>
        )}
        {typeof venue.distanceKm === 'number' && (
          <span className="font-mono-code absolute right-3 top-3 rounded-md bg-[#111111]/90 px-2 py-1 text-[11px] font-medium text-white">
            {venue.distanceKm} km
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-[#111111] group-hover:underline">
            {venue.name}
          </h3>
        </div>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[#787774]">
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            {venue.address.line1}, {venue.address.cityName}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {topFacilities.map((slug) => (
            <span
              key={slug}
              className="rounded bg-[#F7F6F3] px-2 py-0.5 text-[11px] text-[#4E4D49]"
            >
              {FACILITY_LABELS[slug] ?? slug}
            </span>
          ))}
          {venue.facilities.length > 3 && (
            <span className="rounded bg-[#F7F6F3] px-2 py-0.5 text-[11px] text-[#787774]">
              +{venue.facilities.length - 3} more
            </span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between border-t border-[#EAEAEA] pt-4">
          <div className="flex items-center gap-1.5 text-xs text-[#4E4D49]">
            <Users className="h-3.5 w-3.5 text-[#787774]" />
            <span>
              {venue.capacity.minGuests}–{venue.capacity.maxGuests} guests
            </span>
          </div>
          <div className="text-right">
            <span className="text-sm font-semibold text-[#111111]">
              From {formatCurrency(venue.pricingGuidance.startingPrice, venue.pricingGuidance.currency)}
            </span>
            <span className="block text-[11px] text-[#787774]">
              {PRICING_MODEL_LABELS[venue.pricingGuidance.pricingModel]}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
