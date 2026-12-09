import { useEffect } from 'react';
import { VStack } from '@altterisk/game-hub/ui';
import { PageHeader, ReleaseList } from '@altterisk/game-hub';
import { Seo } from '@/components/seo';
import { RELEASES, KIND_LABEL, changelogKey, seen } from '@/lib/changelog';

export default function Changelog() {
  useEffect(() => {
    seen.restore();
    seen.markSeen(changelogKey);
  }, []);
  return (
    <>
      <Seo title="What's new" description="What changed on LOMapR: game data updates, new features and fixes." />
      <VStack align="stretch" spacing={4} py={4}>
        <PageHeader title="What's new" subtitle="Game data updates, new features and fixes." />
        <ReleaseList releases={RELEASES} kindLabel={(k) => KIND_LABEL[k] ?? k} />
      </VStack>
    </>
  );
}
