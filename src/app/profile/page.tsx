import { redirect } from 'next/navigation';

/** The profile is now a section of Settings. */
export default function ProfilePage() {
  redirect('/settings?tab=profile');
}
