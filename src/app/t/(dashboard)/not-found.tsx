import { ErrorView } from '@/components/errors/ErrorView';

/** `notFound()` called from a dashboard page: keeps the sidebar and navbar. */
export default function DashboardNotFound() {
  return <ErrorView kind="not-found" fullScreen={false} homeHref="/dashboard" homeLabel="Dashboard" />;
}
