import Workspace from '../../../src/site-pages/Workspace.jsx';

export const metadata = {
  title: 'Workspace',
  description: 'Your team and project for this hackathon.',
};

export default function Page({ params }) {
  return <Workspace slug={params.slug} />;
}
