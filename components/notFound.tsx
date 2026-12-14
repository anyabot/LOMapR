import { NotFound as HubNotFound } from '@altterisk/game-hub';
import { Seo } from '@/components/seo';
import { nextLink } from '@/lib/hubLink';

const LINKS = [
  { href: '/units/', label: 'Units' },
  { href: '/equipment/', label: 'Equipment' },
  { href: '/enemies/', label: 'Enemies' },
  { href: '/world/', label: 'World' },
];

// Stands in for next/error: OpenNext maps its hashed `next` external to the bare `next` entry, which the Worker bundle cannot resolve.
export default function NotFound() {
  return (
    <>
      <Seo title="Page not found" noindex />
      <HubNotFound renderLink={nextLink} links={LINKS} />
    </>
  );
}
