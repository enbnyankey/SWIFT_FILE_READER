import { ActivitySkeleton } from '../components/Skeletons';

// Shown instantly while this page loads after a menu click.
export default function Loading() {
  return <ActivitySkeleton />;
}
