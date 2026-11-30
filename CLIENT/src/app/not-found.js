'use client';

// Shown for any address that has no page. Signed-out visitors never get here:
// AppShell sends them to /login first, so this always renders inside the app frame.
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileQuestionMark, LayoutDashboard } from 'lucide-react';
import { Button, CARD, EmptyState, Page } from './components/ui';

export default function NotFound() {
  const router = useRouter();
  // Opened directly (typed or pasted address): there is no in-app page to return to.
  const goBack = () => {
    const cameFromApp = document.referrer && new URL(document.referrer).origin === window.location.origin;
    if (cameFromApp && window.history.length > 1) router.back();
    else router.push('/');
  };

  return (
    <Page>
      <section className={`dash-rise ${CARD}`}>
        <EmptyState
          icon={FileQuestionMark}
          title="Page not found"
          text="The page you're looking for doesn't exist or has moved. Check the address, or go back to the dashboard."
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button icon={ArrowLeft} onClick={goBack}>Go back</Button>
            <Button variant="primary" icon={LayoutDashboard} onClick={() => router.push('/')}>Back to dashboard</Button>
          </div>
        </EmptyState>
      </section>
    </Page>
  );
}
