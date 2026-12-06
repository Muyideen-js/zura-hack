import AuthForm from '../../src/site-pages/AuthForm.jsx';

export const metadata = {
  robots: { index: false, follow: true },
  title: 'Sign up',
  description: 'Create your Zura Hack account or sign in.',
};

export default function Page() {
  return <AuthForm />;
}
