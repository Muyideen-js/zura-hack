import AuthForm from '../../src/site-pages/AuthForm.jsx';

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to your Zura Hack account.',
};

export default function Page() {
  return <AuthForm mode="signin" />;
}
