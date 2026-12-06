import { ImageResponse } from 'next/og';
import { OG_SIZE, OgCard } from '../lib/og.jsx';

export const alt = 'Zura Hack: hackathons for builders';
export const size = OG_SIZE;
export const contentType = 'image/png';
export const runtime = 'edge';

export default function Image() {
  return new ImageResponse(
    <OgCard
      kicker="HACKATHONS"
      title="Build it with us."
      subtitle="In-person and online hackathons for devs, designers and founders."
      facts={[['Who', 'Builders'], ['Where', 'Online + in-person'], ['Cost', 'Free']]}
    />,
    size,
  );
}
