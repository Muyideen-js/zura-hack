import { redirect } from 'next/navigation';

// Registration now happens on each hackathon's page after signing up.
export default function Page() {
  redirect('/hackathon');
}
