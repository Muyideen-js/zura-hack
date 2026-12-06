// Structured data (schema.org JSON-LD) so Google understands who we are and what our events are.
export const SITE = 'https://www.zura.com.ng';

// Rendered as a script tag. "<" is escaped so event text can never close the tag.
export function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export const organization = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE}/#org`,
  name: 'Zura Hack',
  url: SITE,
  logo: `${SITE}/logo.png`,
  email: 'hack@zura.com.ng',
  sameAs: ['https://x.com/zura_hack'],
  description: 'Zura Hack runs online and in-person hackathons for developers, designers and founders in Nigeria and beyond.',
};

export const website = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: 'Zura Hack',
  url: SITE,
  publisher: { '@id': `${SITE}/#org` },
};

const MODES = {
  online: 'https://schema.org/OnlineEventAttendanceMode',
  in_person: 'https://schema.org/OfflineEventAttendanceMode',
  both: 'https://schema.org/MixedEventAttendanceMode',
};

// A hackathon as a schema.org Event (eligible for Google's event results).
export function eventSchema(h) {
  const url = `${SITE}/hackathon/${h.slug}`;
  const online = { '@type': 'VirtualLocation', url };
  const place = h.venue_name ? { '@type': 'Place', name: h.venue_name, address: h.venue_address || h.venue_name } : null;
  const location = h.format === 'online' || !place ? online : h.format === 'both' ? [place, online] : place;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: h.name,
    description: h.description || h.summary || `${h.name}, a Zura Hack hackathon.`,
    url,
    image: [`${url}/opengraph-image`],
    startDate: h.starts_at || undefined,
    endDate: h.ends_at || undefined,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: MODES[h.format] || MODES.online,
    location,
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      url,
      price: 0,
      priceCurrency: 'NGN',
      availability: 'https://schema.org/InStock',
      validFrom: h.registration_opens_at || undefined,
    },
    organizer: { '@type': 'Organization', name: 'Zura Hack', url: SITE },
  };
}
