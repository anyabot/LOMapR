import { HStack, Text, Spinner } from '@altterisk/game-hub/ui';
import { SegmentedButtons, SettingRow } from '@altterisk/game-hub';
import { useAppSelector, useAppDispatch } from "@/hooks";
import { selectRegion, setRegion, Region } from "@/store/regionSlice";
import {
  selectMtl, selectKrMtl, selectCommunity,
  selectMtlLoaded, selectKrMtlLoaded, selectCommunityLoaded,
  setMtl, setKrMtl, setCommunity,
} from "@/store/translationSlice";

const REGION_OPTIONS: { value: Region; label: string }[] = [
  { value: "global", label: "🌐 Global" },
  { value: "kr",     label: "🇰🇷 KR" },
];

const ON_OFF = [{ value: "on", label: "On" }, { value: "off", label: "Off" }];

interface LayerDef {
  key:     "mtl" | "krMtl" | "community";
  label:   string;
  desc:    string;
  warning?: string;
}

const LAYERS: LayerDef[] = [
  {
    key:     "mtl",
    label:   "MTL",
    desc:    "Machine-translated skill text for the global region.",
    warning: "KR region: may contain outdated info if global lags behind KR updates.",
  },
  {
    key:     "krMtl",
    label:   "KR MTL",
    desc:    "Machine-translated KR-exclusive skills not yet in global.",
    warning: "Contains KR updates and new units not available in global.",
  },
  {
    key:     "community",
    label:   "Community",
    desc:    "Fan-translation overlay from the community.",
    warning: "May be outdated — not kept in sync with game updates.",
  },
];

export function TranslationSettings() {
  const mtl       = useAppSelector(selectMtl);
  const krMtl     = useAppSelector(selectKrMtl);
  const community = useAppSelector(selectCommunity);

  const mtlLoaded       = useAppSelector(selectMtlLoaded);
  const krMtlLoaded     = useAppSelector(selectKrMtlLoaded);
  const communityLoaded = useAppSelector(selectCommunityLoaded);

  const dispatch = useAppDispatch();

  const values  = { mtl, krMtl, community };
  const loaded  = { mtl: mtlLoaded, krMtl: krMtlLoaded, community: communityLoaded };
  const setters = {
    mtl:       (v: boolean) => dispatch(setMtl(v)),
    krMtl:     (v: boolean) => dispatch(setKrMtl(v)),
    community: (v: boolean) => dispatch(setCommunity(v)),
  };

  return (
    <>
      {LAYERS.map(({ key, label, desc, warning }) => (
        <SettingRow key={key} label={label} hint={(
          <>
            {desc}
            {warning && <Text as="span" display="block" color="orange.300">⚠ {warning}</Text>}
          </>
        )}>
          <HStack spacing={2}>
            {values[key] && !loaded[key] && <Spinner size="xs" color="whiteAlpha.400" />}
            <SegmentedButtons label={label} options={ON_OFF} selected={values[key] ? "on" : "off"}
              onToggle={(v) => setters[key](v === "on")} />
          </HStack>
        </SettingRow>
      ))}
    </>
  );
}

export function RegionSetting() {
  const region   = useAppSelector(selectRegion);
  const dispatch = useAppDispatch();

  return (
    <SettingRow label="Server" hint="Game data from the Global or the Korean server. KR is usually ahead.">
      <SegmentedButtons label="Server" options={REGION_OPTIONS} selected={region}
        onToggle={(v) => { if (v !== region) dispatch(setRegion(v as Region)); }} />
    </SettingRow>
  );
}
