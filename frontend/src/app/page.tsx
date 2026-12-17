import { redirect } from 'next/navigation';

// The proxy sends logged-out users to /login before this ever runs.
export default function Home() {
  redirect('/dashboard');
}