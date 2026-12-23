import { Badge } from '@altterisk/game-hub/ui';

export const KR_DIFF_ICON = '/images/shop/icon-platform-onestore.png';
export const KR_DIFF_LABEL = 'The KR server shows different art for this skin';

export function KrDiffBadge() {
  return (
    <Badge position="absolute" top={1} right={1} zIndex={1} colorScheme="accent" fontSize="2xs" title={KR_DIFF_LABEL}>KR</Badge>
  );
}
