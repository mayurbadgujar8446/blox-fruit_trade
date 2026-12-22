export type ItemCategory = 'Fruits' | 'Skins' | 'Gamepasses' | 'Limiteds' | 'Other';

export type ItemTrend =
  | 'stable'
  | 'overpaid'
  | 'underpaid'
  | 'rising'
  | 'dropping'
  | 'neutral';

export interface BloxItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: string;
  image: string | null;
  tradeable: boolean | null;
  type: string | null;
  value: {
    regular: number | null;
    permanent: number | null;
  };
  demand: {
    regular: number | null;
    permanent: number | null;
  };
  trend: {
    regular: string | null;
    permanent: string | null;
  };
  beliPrice: number | null;
  robuxPrice: number | null;
  bestUsedFor: string | null;
  updatedAt: string | null;
  valueUrl: string | null;
  /** True when created or modified via the Admin Panel */
  isOverridden?: boolean;
  hidden?: boolean;
}

export interface StockFruit {
  name: string;
  image: string | null;
  rarity: string | null;
  fruitType: string | null;
  beliPrice: number | null;
  robuxPrice: number | null;
  value: {
    regular: number | null;
    permanent: number | null;
  };
  demand: {
    regular: number | null;
    permanent: number | null;
  };
  trend: {
    regular: string | null;
    permanent: string | null;
  };
  bestUsedFor: string | null;
  valueUrl: string | null;
}

export interface StockSide {
  startedAt: number | null;
  resetsAt: number | null;
  periodMs: number | null;
  fruits: StockFruit[];
}

export type DataSource = 'live' | 'cache' | 'fallback' | 'manual';

export interface StockSnapshot {
  normal: StockSide;
  mirage: StockSide;
  fetchedAt: number;
  stale: boolean;
  source: DataSource;
  warning?: string;
}

export interface ValuesResponse {
  items: BloxItem[];
  source: DataSource;
  fetchedAt: number;
  warning?: string;
  announcement?: string;
}

export interface TradeSlot {
  itemId: string;
  name: string;
  kind: 'regular' | 'permanent';
  quantity: number;
  unitValue: number;
  image: string | null;
  rarity: string;
}

export interface TradeListing {
  id: string;
  ownerId?: string | null;
  ownerName?: string | null;
  traderName: string;
  contact: string;
  note: string;
  offering: TradeSlot[];
  lookingFor: TradeSlot[];
  offeringTotal: number;
  lookingForTotal: number;
  verdict: WflLabel;
  diffPercent: number;
  status: 'open' | 'closed';
  createdAt: string;
  votes: {
    w: number;
    f: number;
    l: number;
  };
}

export interface ItemOverride {
  id: string;
  name?: string;
  category?: ItemCategory;
  rarity?: string;
  image?: string | null;
  tradeable?: boolean | null;
  type?: string | null;
  value?: {
    regular?: number | null;
    permanent?: number | null;
  };
  demand?: {
    regular?: number | null;
    permanent?: number | null;
  };
  trend?: {
    regular?: string | null;
    permanent?: string | null;
  };
  beliPrice?: number | null;
  robuxPrice?: number | null;
  bestUsedFor?: string | null;
  hidden?: boolean;
  isCustom?: boolean;
  updatedAt: string;
}

export interface ManualStockOverride {
  enabled: boolean;
  normalNames: string[];
  mirageNames: string[];
  updatedAt: string;
}

export interface AppSettings {
  proxyEnabled: boolean;
  announcement: string;
}

export interface AppStore {
  overrides: Record<string, ItemOverride>;
  listings: TradeListing[];
  manualStock: ManualStockOverride;
  settings: AppSettings;
}

export type WflLabel = 'Big W' | 'Small W' | 'okey-okey' | 'Small L' | 'Super L';

export interface WflResult {
  giveTotal: number;
  receiveTotal: number;
  diff: number;
  percent: number;
  label: WflLabel;
  tone: 'big-win' | 'small-win' | 'fair' | 'small-loss' | 'super-loss';
  description: string;
}
