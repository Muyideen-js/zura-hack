import Admin from '../../src/site-pages/Admin.jsx';

export const metadata = {
  title: 'Organizer console',
  description: 'Manage Zura Hack hackathons.',
  robots: { index: false },
};

export default function Page() {
  return <Admin />;
}
