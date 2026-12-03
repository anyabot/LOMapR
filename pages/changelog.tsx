import { VStack } from '@altterisk/game-hub/ui';
import { PageHeader, ReleaseList } from '@altterisk/game-hub';
import { Seo } from '@/components/seo';
import { RELEASES, KIND_LABEL } from '@/lib/changelog';

export default function Changelog() {
  return (
    <>
      <Seo title="Changelog" description="What changed on LOMapR: game data updates, new features and fixes." />
      <VStack align="stretch" spacing={4} py={4}>
        <PageHeader title="Changelog" subtitle="Game data updates, new features and fixes." />
        <ReleaseList releases={RELEASES} kindLabel={(k) => KIND_LABEL[k] ?? k} />
      </VStack>
    </>
  );
}
