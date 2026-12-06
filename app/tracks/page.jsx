import Tracks from '../../src/site-pages/Tracks.jsx';

export const metadata = {
  alternates: { canonical: '/tracks' },
  title: 'Tracks, prizes and rules',
  description: 'Zura Hack tracks, prizes, judging criteria, rules and submission checklist.',
};

export default function Page() {
  return <Tracks />;
}
