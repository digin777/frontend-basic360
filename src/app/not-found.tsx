import type { Metadata } from 'next';
import { ErrorView } from '@/components/errors/ErrorView';

export const metadata: Metadata = { title: 'Page not found' };

/** Any URL that matches no page. */
export default function NotFound() {
  return <ErrorView kind="not-found" homeHref="/" homeLabel="Go home" />;
}
