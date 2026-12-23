import { useEffect, useRef, useState, useSyncExternalStore, type Ref } from 'react';
import { Box, Center, CopyIcon, HStack, Image, Text, Tooltip, Wrap, WrapItem } from '@altterisk/game-hub/ui';
import {
  ActionButton, ControlRow, ControlSection, OverlaySelect, SegmentedControl, ToggleRow,
} from '@altterisk/game-hub/viewer';
import {
  STILL_FORMATS, VIDEO_FORMATS, stillBlob, useCanvasCapture,
  type AnimFormat, type CanvasCapture, type CaptureProgress, type StillCrop, type StillFormat, type VideoFormat, type VideoLength,
} from '@altterisk/game-hub/capture';
import { saveBlob } from '@altterisk/game-hub/persist';
import { copyText } from '@altterisk/game-hub';
import { buildViewerShareUrl } from '@/lib/viewerShare';

export const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2].map((v) => ({ value: String(v), label: `${v}×` }));

export const CANVAS_ASPECTS = [
  { value: 'fill', label: 'Fill panel', ratio: 0 },
  { value: '4:3', label: '4:3', ratio: 4 / 3 },
  { value: '16:10', label: '16:10', ratio: 16 / 10 },
  { value: '16:9', label: '16:9', ratio: 16 / 9 },
  { value: '19.5:9', label: '19.5:9', ratio: 19.5 / 9 },
];

// Session-wide, so switching skins keeps the chosen value.
function sessionStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const set = (next: T) => { value = next; listeners.forEach((cb) => cb()); };
  const use = (): [T, (next: T) => void] => [
    useSyncExternalStore(
      (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
      () => value,
      () => initial,
    ),
    set,
  ];
  return { use, set };
}

const speedStore = sessionStore(1);
const aspectStore = sessionStore('fill');
export const useViewerSpeed = speedStore.use;
export const useViewerAspect = aspectStore.use;

export function applySharedSettings(share: { speed?: number; aspect?: string } | null) {
  if (!share) return;
  if (share.speed != null && SPEED_OPTIONS.some((o) => Number(o.value) === share.speed)) speedStore.set(share.speed);
  if (share.aspect && CANVAS_ASPECTS.some((a) => a.value === share.aspect)) aspectStore.set(share.aspect);
}

export function AspectHost({ hostRef, aspect, visible }: { hostRef: Ref<HTMLDivElement>; aspect: string; visible: boolean }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const ratio = CANVAS_ASPECTS.find((a) => a.value === aspect)?.ratio ?? 0;
  const box = ratio && size.w && size.h
    ? (size.w / size.h > ratio
      ? { width: `${Math.round(size.h * ratio)}px`, height: `${size.h}px` }
      : { width: `${size.w}px`, height: `${Math.round(size.w / ratio)}px` })
    : { width: '100%', height: '100%' };
  return (
    <Center ref={frameRef} position="absolute" inset={0}>
      <Box ref={hostRef} style={box} opacity={visible ? 1 : 0}
        outline={ratio ? '1px dashed' : undefined} outlineColor="whiteAlpha.300" />
    </Center>
  );
}

export type Still = { canvas: HTMLCanvasElement; name: string };
export type RenderStill = (crop: StillCrop) => Still | null | undefined;

export function useViewerCapture({ app, resolution, fileStem, loop }: {
  app: () => any | null;
  resolution: () => number;
  fileStem: () => string;
  loop?: (format: AnimFormat, progress: CaptureProgress) => Promise<void>;
}): CanvasCapture {
  return useCanvasCapture({
    app, resolution, fileStem, loop,
    labels: { unsupported: 'Video recording is not supported in this browser', withAudio: 'with audio', visualOnly: 'video only' },
  });
}

// The stage is extracted at the given resolution; a transparent background stays transparent.
export function renderView(app: any, PIXI: any, resolution: number): HTMLCanvasElement | null {
  if (!app || !PIXI) return null;
  return app.renderer.extract.canvas({
    target: app.stage,
    frame: new PIXI.Rectangle(0, 0, app.screen.width, app.screen.height),
    resolution,
  }) as HTMLCanvasElement;
}

async function saveStill(capture: CanvasCapture, render: RenderStill) {
  await capture.run(async () => {
    const still = render(capture.stillCrop);
    if (!still) throw new Error('Nothing to save yet');
    saveBlob(await stillBlob(still.canvas, capture.stillFormat), `${still.name}.${capture.stillFormat}`);
  });
}

async function copyStill(capture: CanvasCapture, render: RenderStill) {
  let copied = false;
  await capture.run(async () => {
    const png = Promise.resolve().then(() => {
      const still = render(capture.stillCrop);
      if (!still) throw new Error();
      return stillBlob(still.canvas, 'png');
    });
    try {
      // write() must start inside the click, before the render, or the clipboard permission lapses.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      copied = true;
    } catch {
      throw new Error('Could not copy the image');
    }
  });
  if (copied) capture.setStatus('Image copied');
}

function CopyImageButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <Box as="button" onClick={onClick} disabled={disabled} display="flex" alignItems="center" gap={1.5} px={2} py={1.5}
      borderRadius="md" bg="blackAlpha.600" border="1px solid" borderColor="whiteAlpha.200"
      color={disabled ? 'gray.600' : 'gray.100'} opacity={disabled ? 0.5 : 1} cursor={disabled ? 'not-allowed' : 'pointer'}
      transition="all 0.15s" _hover={disabled ? {} : { bg: 'blackAlpha.800', borderColor: 'whiteAlpha.400' }}>
      <CopyIcon boxSize="14px" />
      <Text fontSize="xs" whiteSpace="nowrap">Copy image</Text>
    </Box>
  );
}

export function useShareLink(state: () => { version?: string; speed?: number; aspect?: string }) {
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(''), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  const share = async () => {
    const url = buildViewerShareUrl(window.location.href, state());
    setStatus(await copyText(url) ? 'Link copied' : 'Could not copy the link');
  };
  return { status, share };
}

export function PlaybackSection({ playing, onTogglePlay, onRestart, speed, onSpeed }: {
  playing?: boolean;
  onTogglePlay?: () => void;
  onRestart?: () => void;
  speed?: number;
  onSpeed?: (speed: number) => void;
}) {
  return (
    <ControlSection title="Playback">
      {(onTogglePlay || onRestart) && (
        <Wrap spacing={1} justify="flex-end">
          {onTogglePlay && (
            <WrapItem>
              <ActionButton icon={playing ? 'pause' : 'play'} label={playing ? 'Pause' : 'Play'} onClick={onTogglePlay} />
            </WrapItem>
          )}
          {onRestart && <WrapItem><ActionButton icon="reload" label="Restart" onClick={onRestart} /></WrapItem>}
        </Wrap>
      )}
      {onSpeed && speed != null && (
        <ControlRow label="Speed">
          <OverlaySelect icon="speed" value={String(speed)} options={SPEED_OPTIONS} minW="0" label="Playback speed"
            onChange={(v) => onSpeed(Number(v))} />
        </ControlRow>
      )}
    </ControlSection>
  );
}

export function CaptureSection({ capture, ready = true, render, onSave, saving = false, onShare, shareStatus, theater, onTheater }: {
  capture?: CanvasCapture;
  ready?: boolean;
  render?: RenderStill;
  onSave?: () => void;
  saving?: boolean;
  onShare?: () => void;
  shareStatus?: string;
  theater: boolean;
  onTheater: (on: boolean) => void;
}) {
  const busy = !!capture && (capture.recording || capture.exporting);
  return (
    <ControlSection title="Capture">
      {capture && render ? (<>
        <Wrap spacing={1} justify="flex-end">
          <WrapItem>
            <OverlaySelect icon="record" value={capture.videoFormat} options={VIDEO_FORMATS} minW="0" label="Video format"
              onChange={(v) => { if (!busy) capture.setVideoFormat(v as VideoFormat); }} />
          </WrapItem>
          {capture.canLoop && capture.videoFormat !== 'webm' && (
            <WrapItem>
              <OverlaySelect icon="loop" value={capture.videoLength} minW="0" label="Video length"
                options={[{ value: 'record', label: 'Record' }, { value: 'loop', label: 'One loop' }]}
                onChange={(v) => { if (!busy) capture.setVideoLength(v as VideoLength); }} />
            </WrapItem>
          )}
          <WrapItem>
            <ActionButton icon="record" label={capture.recording ? 'Stop recording' : 'Record'}
              onClick={capture.record} disabled={!ready || (capture.exporting && !capture.recording)}
              busy={capture.exporting && !capture.recording} active={capture.recording} />
          </WrapItem>
        </Wrap>
        <Wrap spacing={1} justify="flex-end">
          <WrapItem>
            <OverlaySelect icon="save" value={capture.stillFormat} options={STILL_FORMATS} minW="0" label="Image format"
              onChange={(v) => capture.setStillFormat(v as StillFormat)} />
          </WrapItem>
          <WrapItem>
            <OverlaySelect icon="aspect" value={capture.stillCrop} minW="0" label="Image area"
              options={[{ value: 'bounds', label: 'Whole figure' }, { value: 'view', label: 'Current view' }]}
              onChange={(v) => capture.setStillCrop(v as StillCrop)} />
          </WrapItem>
          <WrapItem>
            <ActionButton icon="save" label="Save" disabled={!ready || busy}
              onClick={() => { void saveStill(capture, render); }} />
          </WrapItem>
          <WrapItem>
            <CopyImageButton disabled={!ready || busy} onClick={() => { void copyStill(capture, render); }} />
          </WrapItem>
        </Wrap>
        {capture.status && <Text fontSize="xs" color="gray.500" textAlign="right">{capture.status}</Text>}
      </>) : onSave && (
        <Wrap spacing={1} justify="flex-end">
          <WrapItem><ActionButton icon="save" label="Save PNG" onClick={onSave} busy={saving} /></WrapItem>
        </Wrap>
      )}
      {onShare && (
        <Wrap spacing={1} justify="flex-end" align="center">
          {shareStatus && <WrapItem><Text fontSize="xs" color="green.300">{shareStatus}</Text></WrapItem>}
          <WrapItem><ActionButton icon="share" label="Share link" onClick={onShare} /></WrapItem>
        </Wrap>
      )}
      <ToggleRow label="Theatre" value={theater} onChange={onTheater} />
    </ControlSection>
  );
}

export function AspectRow({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <ControlRow label="Aspect">
      <OverlaySelect icon="aspect" value={value} minW="0" label="Canvas aspect ratio"
        options={CANVAS_ASPECTS.map((a) => ({ value: a.value, label: a.label }))} onChange={onChange} />
    </ControlRow>
  );
}

export function FaceRow({ value, options, onChange }: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  if (!options.length) return null;
  return (
    <ControlRow label="Face">
      <OverlaySelect icon="face" value={value} options={options} onChange={onChange} minW="0" label="Face expression" />
    </ControlRow>
  );
}

// `base` depends on whether a KR variant exists.
export function variantMeta(key: string, hasKr: boolean): { icon: string; label: string; short: string } {
  const map: Record<string, { icon: string; label: string; short: string }> = {
    base:  { icon: hasKr ? '/images/shop/icon-platform-vfun.png' : '/images/shop/icon-platform-onestore.png', label: 'Uncensored', short: 'Original' },
    kr:    { icon: '/images/shop/icon-platform-onestore.png', label: 'KR (Uncensored)', short: 'KR' },
    sfw:   { icon: '/images/shop/icon-platform-google.png',   label: 'Censored (Google Play)', short: 'Censored' },
    rplus: { icon: '/images/shop/icon-secret-marks.png',      label: 'R+ (Uncensored)', short: 'R+' },
  };
  return map[key] ?? { icon: '/images/shop/icon-platform-onestore.png', label: key, short: key };
}

export function VariantRow({ keys, active, hasKr, onSelect }: {
  keys: string[];
  active: string;
  hasKr: boolean;
  onSelect: (key: string) => void;
}) {
  if (keys.length < 2) return null;
  return (
    <ControlRow label="Version">
      <SegmentedControl value={active} onChange={onSelect} ariaLabel="Skin version"
        options={keys.map((key) => {
          const meta = variantMeta(key, hasKr);
          return { value: key, label: meta.short, title: meta.label, image: meta.icon };
        })} />
    </ControlRow>
  );
}

export const PARTS_META: Record<string, { icon: string; label: string }> = {
  LOBBY_ANIMATION:        { icon: '/images/shop/UI_ShopL2DIcon.png',        label: 'Live 2D lobby animation' },
  VOICE:                  { icon: '/images/shop/UI_ShopVoiceIcon.png',       label: 'Voice' },
  SD_EFFECT:              { icon: '/images/shop/UI_ShopFxIcon.png',          label: 'SD battle effects' },
  SD_ANIMATION:           { icon: '/images/shop/UI_ShopSDAnimIcon.png',      label: 'SD battle animation' },
  PROPS:                  { icon: '/images/shop/UI_ShopObjectIcon.png',      label: 'Props / objects' },
  DAMAGE_IMAGE:           { icon: '/images/shop/UI_ShopDamagedIcon.png',     label: 'Damaged skin image' },
  DAMAGE_LOBBY_ANIMATION: { icon: '/images/shop/UI_ShopDamagedL2DIcon.png', label: 'Damaged Live 2D animation' },
  RPLUS:                  { icon: '/images/shop/UI_ShopRPlusIcon.png',       label: 'R+ (uncensored) art' },
};

export function IncludedSection({ parts }: { parts: string[] }) {
  const known = parts.filter((p) => PARTS_META[p]);
  return (
    <ControlSection title="Skin includes">
      {known.length > 0 && (
        <HStack spacing={1} flexWrap="wrap">
          {known.map((p) => (
            <Tooltip key={p} label={PARTS_META[p].label} fontSize="xs" hasArrow placement="top">
              <Image src={PARTS_META[p].icon} alt={PARTS_META[p].label} boxSize="32px" />
            </Tooltip>
          ))}
        </HStack>
      )}
    </ControlSection>
  );
}
