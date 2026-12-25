export type PageId = 'checklist' | 'daily' | 'selection' | 'competitor' | 'main-image' | 'pricing' | 'reports';

export interface LiveEventPayload {
  scope: string;
  file: string;
  ts: number;
}

export interface DailySummaryRow {
  [key: string]: string | number | null | undefined;
  _date: string;
  _exposure: number | null;
  _clicks: number | null;
  _orders: number | null;
  _validOrders: number | null;
  _refundOrders: number | null;
  _gmv: number | null;
  _cost: number | null;
  _grossProfit: number | null;
  _netProfit: number | null;
  _score: number | null;
  _marginPct: number | null;
}

export interface DailySummaryResponse {
  headers: string[];
  rows: DailySummaryRow[];
  dates: string[];
}

export interface CsvTable {
  headers: string[];
  rows: Record<string, string>[];
}

export interface DailySourceLink {
  key: string;
  label: string;
  url: string;
}

export interface DailyDetailResponse {
  date: string;
  summary: DailySummaryRow | null;
  orders: CsvTable;
  exposure: CsvTable;
  markdown: string | null;
  htmlUrl: string | null;
  mdUrl?: string | null;
  rawJsonUrl?: string | null;
  sourceLinks?: DailySourceLink[];
}

export interface AssetImageItem {
  name: string;
  rel: string;
  relInProduct: string;
  url: string;
  group: 'candidates' | 'board' | 'ours' | 'competitors';
  size: number;
  mtimeMs: number;
}

export interface AssetProductEntry {
  product_id: string;
  product_name: string;
  cover: string;
  total: number;
  latestMtimeMs: number;
  date: string;
  groups: {
    candidates: AssetImageItem[];
    board: AssetImageItem[];
    ours: AssetImageItem[];
    competitors: AssetImageItem[];
  };
}

export interface AssetsIndexResponse {
  products: Record<string, AssetProductEntry>;
  count: number;
  totalImages: number;
}

export interface LightboxItem {
  url: string;
  title: string;
  desc?: string;
  fileName?: string;
  badge?: string;
  sourceUrl?: string;
}

export interface MainImageBoardImage {
  title: string;
  image_url: string;
  desc?: string;
}

export interface MainImageCard {
  id: string;
  group: 'ours' | 'candidate' | 'competitor';
  label: string;
  badge?: string;
  badge_color?: 'red' | 'orange' | 'dark' | 'green';
  image_url: string;
  price_text?: string;
  price_sub?: string;
  title: string;
  desc?: string;
  source_url?: string;
  highlight?: boolean;
}

export interface MainImageCompetitorRow {
  shop: string;
  title: string;
  price: string;
  sales: string;
  feature: string;
  url?: string;
}

export interface MainImageBoardData {
  date: string;
  title: string;
  product_id: string;
  product_name: string;
  baseline?: {
    exposure?: number;
    ctr?: string;
    cvr?: string;
    price?: string;
  };
  board_images?: MainImageBoardImage[];
  cards: MainImageCard[];
  competitor_table?: MainImageCompetitorRow[];
  notes?: string;
}

export interface MainImageListItem {
  name: string;
  rel: string;
  type?: 'file' | 'auto-assets';
  format: 'json' | 'html';
  date: string;
  size: number;
  mtimeMs: number;
  rawUrl: string;
  title: string;
  product_id: string;
  product_name: string;
  data: MainImageBoardData | null;
}

export interface PricingSku {
  name: string;
  role: '引流款' | '主推款' | '利润款' | string;
  cost: number;
  shipping: number;
  list_price: number;
  coupon: number;
  competitor_price?: number;
}

export interface PricingProduct {
  id: string;
  name: string;
  product_id: string;
  image_url?: string;
  gallery?: string[];
  source_url?: string;
  backup_source_urls?: string[];
  competitor_url?: string;
  competitor_price_range?: string;
  verdict: '推荐上架' | '谨慎' | '淘汰' | string;
  notes?: string;
  skus: PricingSku[];
}

export interface PricingBoardData {
  date: string;
  title: string;
  default_fee_rate: number;
  default_shipping_insurance: number;
  default_return_loss_rate: number;
  products: PricingProduct[];
}

export interface PricingListItem {
  name: string;
  rel: string;
  format: 'json' | 'html';
  date: string;
  size: number;
  mtimeMs: number;
  rawUrl: string;
  title: string;
  productCount: number;
  data: PricingBoardData | null;
}

export interface ReportListItem {
  name: string;
  rel: string;
  ext: '.md' | '.html' | string;
  category: string;
  date: string;
  size: number;
  mtimeMs: number;
  rawUrl: string;
}

export interface ReportListResponse {
  items: ReportListItem[];
  categories: string[];
}

// ===== 选品中心（Product Selection）=====

export interface SelectionReason {
  dim: string;
  tag: '强' | '优' | '稳' | '需关注' | string;
  detail: string;
}

export interface SelectionScreenshot {
  label: string;
  src: string;
  src_raw?: string;
  meta?: string;
  url?: string;
  type?: 'web' | 'phone' | string;
}

export interface SelectionExtraLink {
  label: string;
  url: string;
}

export interface SelectionItem {
  name: string;
  shop?: string;
  decision?: '优先找货' | '看成本' | '暂缓' | string;
  sales?: string;
  share?: string;
  cards?: string;
  price?: string | null;
  image?: string | null;
  image_raw?: string | null;
  cmm?: string;
  dy?: string;
  supply_url?: string;
  extra_links?: SelectionExtraLink[];
  screenshots?: SelectionScreenshot[];
  reasons?: SelectionReason[];
  evidence?: string;
  days?: string[][];
  peer?: string;
  why?: string;
  supply?: string;
  reconsider?: string;
}

export interface SelectionRejectedItem {
  name: string;
  url?: string;
  image?: string | null;
  reason: string;
}

export interface SelectionProcessStep {
  action: string;
  why: string;
  observed: string;
  decision: string;
}

export interface SelectionImaRound {
  title: string;
  ask?: string;
  reply?: string;
  issues?: string;
  corrections?: string;
}

export interface SelectionImaReview {
  url?: string;
  disclaimer?: string;
  rounds?: SelectionImaRound[];
  final_adjustments?: string[];
}

export interface SelectionBatchData {
  date?: string;
  title?: string;
  scope?: string;
  rows?: number;
  unique?: number;
  deep?: number;
  rates?: {
    fee?: string;
    loss?: string;
    insurance?: string;
    target?: string;
  };
  items: SelectionItem[];
  rejected?: SelectionRejectedItem[];
  process?: SelectionProcessStep[];
  ima_review?: SelectionImaReview;
  next?: string;
  limits?: string;
}

export interface SelectionBatchListItem {
  id: string;
  name: string;
  rel: string;
  relData: string;
  fileUrl: string;
  date: string;
  title: string;
  mtimeMs: number;
  size: number;
  reportMdUrl?: string | null;
  indexHtmlUrl?: string | null;
  data: SelectionBatchData | null;
}

export interface CompetitorPoolShop {
  rank?: number;
  tier?: string;
  shop_name: string;
  sources?: string[];
  sec_shop_id?: string | null;
  chanmama_shop_url?: string | null;
  score?: number;
  shop_scale?: string;
  top_product?: {
    title?: string;
    promotion_id?: string;
    chanmama_url?: string;
    price?: string;
    sales?: string;
    card_ratio?: string;
    listed_at?: string;
    tags?: string[];
  };
  other_products_summary?: string;
  snapshots?: string[];
}

export interface CompetitorPoolFile {
  name: string;
  rel: string;
  fileUrl: string;
  date: string;
  mtimeMs: number;
  data: {
    date?: string;
    benchmark_shop?: string;
    criteria?: Record<string, string>;
    core_shops?: CompetitorPoolShop[];
    observe_shops?: CompetitorPoolShop[];
  };
}

export interface MobileCandidateShop {
  rank?: number;
  tier?: string;
  shop_name: string;
  rating?: number;
  positive_rate?: string;
  followers?: number;
  total_sales?: string;
  monthly_new?: number | null;
  recent_30d_search?: string;
  ship_from?: string | null;
  white_label_check?: string;
  structure_fit?: string;
  hero_product?: {
    title?: string;
    price?: number;
    original_price?: number;
    price_note?: string;
    sales?: string;
    sku_count?: number | null;
    labels?: string[];
  };
  top_products_by_sales?: {
    rank?: number;
    title: string;
    price?: number;
    sales?: string;
    note?: string;
  }[];
  snapshots?: {
    pdp?: string | null;
    pdp_url?: string;
    shop_sales?: string | null;
    shop_sales_url?: string;
    note?: string;
  };
}

export interface MobileCandidatesFile {
  name: string;
  rel: string;
  fileUrl: string;
  date: string;
  mtimeMs: number;
  data: {
    date?: string;
    search_keywords_explored?: string[];
    shops?: MobileCandidateShop[];
  };
}

export interface CompetitorSnapshotProduct {
  product_id?: string;
  title: string;
  cmm_url?: string;
  price?: number | string | null;
  sales_raw?: string;
  card_ratio?: number | string | null;
  review_info?: string;
  ip_note?: string;
  image?: string;
  image_url?: string;
  screenshot_url?: string;
}

export interface CompetitorSnapshotFile {
  name: string;
  rel: string;
  fileUrl: string;
  date: string;
  shop_name: string;
  shop_meta?: {
    id?: string;
    score?: string | number;
    style?: string;
    url?: string;
    status?: string;
  };
  products: CompetitorSnapshotProduct[];
  reviews_delta?: unknown[];
  mtimeMs: number;
}

export interface SelectionListResponse {
  batches: SelectionBatchListItem[];
  competitorPools: CompetitorPoolFile[];
  mobileCandidates: MobileCandidatesFile[];
  snapshots: CompetitorSnapshotFile[];
}

// ===== 同行竞争（Competitor）=====

export interface WatchedProductImage {
  name: string;
  url: string;
  group: string;
  rel: string;
}

export interface WatchedProductSupplier {
  name: string;
  typical_cost?: string;
}

export interface WatchedProduct {
  product_id: string;
  alias: string;
  title: string;
  role: string;
  status: string;
  competitor_search_keyword: string;
  cost_reference: number | null;
  suppliers: WatchedProductSupplier[];
  cover: string;
  images: WatchedProductImage[];
  assetTotal: number;
}

export interface CompetitorPriceItem {
  screen?: number;
  position?: string;
  title?: string;
  similarity?: string;
  detail?: string;
  price?: string;
  priceValue?: number | null;
  sales?: string | null;
  shop?: string | null;
  tags?: string[];
  url?: string;
  image_url?: string;
}

export interface CompetitorPriceStats {
  count: number;
  totalCount: number;
  min: number | null;
  median: number | null;
  avg: number | null;
  max: number | null;
  trimmedCount?: number;
  trimmedRange?: string;
  trimmedAvg?: number;
  verdict?: string;
}

export interface CompetitorPriceFile {
  name: string;
  rel: string;
  fileUrl: string;
  date: string;
  generated_at?: string;
  device?: string;
  capture_method?: string;
  keyword: string;
  alias: string;
  productId: string;
  product_links?: {
    doudian_edit?: string;
    compass_detail?: string;
    c_end_detail?: string;
  } | null;
  cost_reference: number | null;
  stats: CompetitorPriceStats;
  screenshots: string[];
  products: CompetitorPriceItem[];
  notes: string[];
  mtimeMs: number;
}

export interface CompetitorMdReport {
  name: string;
  rel: string;
  date: string;
  size: number;
  mtimeMs: number;
  fileUrl: string;
  rawUrl: string;
  content: string;
}

export interface CompetitorScreenshotFile {
  name: string;
  rel: string;
  date: string;
  url: string;
  size: number;
  mtimeMs: number;
}

export interface CompetitorOverviewResponse {
  watchedProducts: WatchedProduct[];
  priceFiles: CompetitorPriceFile[];
  mdReports: CompetitorMdReport[];
  screenshots: CompetitorScreenshotFile[];
}

export interface MobileDeviceInfo {
  id: string;
  state: string;
}

export interface MobileActiveJob {
  running: boolean;
  mode: 'watched' | 'keyword' | 'dry' | string;
  keyword: string;
  startedAt: string;
  finishedAt: string;
  exitCode: number | null;
  logs: string[];
}

export interface MobileCompetitorStatusResponse {
  adbAvailable: boolean;
  devices: MobileDeviceInfo[];
  onlineCount: number;
  appiumReady: boolean;
  appiumStarting: boolean;
  activeJob: MobileActiveJob;
}

// ===== 每日运营清单（Checklist）=====

export type ChecklistOwner = 'human' | 'agent' | 'hybrid';

export interface ChecklistLink {
  label: string;
  url?: string;
  external?: boolean;
  page?: PageId;
  query?: Record<string, string>;
}

export interface DailyChecklistTask {
  id: string;
  title: string;
  timeSlot: string;
  owner: ChecklistOwner;
  skill?: string;
  agentPrompt?: string;
  summary: string;
  points: string[];
  links?: ChecklistLink[];
}

export interface PeriodicChecklistTask {
  id: string;
  title: string;
  cadence: string;
  cadenceDays: number;
  owner: ChecklistOwner;
  skill?: string;
  agentPrompt?: string;
  summary: string;
  points: string[];
  links?: ChecklistLink[];
}

export interface DailyCheckRecord {
  done: boolean;
  doneAt?: string;
  note?: string;
  sessionId?: string;
  sessionTitle?: string;
  manualOverride?: boolean;
}

export interface CustomTodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface ChecklistState {
  version: number;
  dailyTasks: DailyChecklistTask[];
  periodicTasks: PeriodicChecklistTask[];
  dailyChecks: Record<string, Record<string, DailyCheckRecord>>;
  periodicLastDone: Record<string, { date: string; note?: string }>;
  customTodos: Record<string, CustomTodoItem[]>;
}

export interface ChecklistReportLink {
  label: string;
  page?: PageId;
  query?: Record<string, string>;
  url?: string;
  date?: string;
  isToday?: boolean;
  kind?: 'html' | 'board' | 'md' | string;
}

export interface ChecklistAutoHints {
  today: string;
  yesterday: string;
  daily: Record<string, { autoDone: boolean; badge: string; reports?: ChecklistReportLink[] }>;
  periodic: Record<string, string>;
}

export interface ChecklistSessionStep {
  title: string;
  status: 'pending' | 'in_progress' | 'running' | 'done' | 'completed' | 'failed' | 'error' | string;
}

export interface ChecklistSessionProgress {
  totalSteps: number;
  stepsDone: number;
  stepsTotal: number;
  currentStep?: string;
  steps: ChecklistSessionStep[];
  lastSummary?: string;
}

export interface ChecklistSessionIssue {
  level: 'error' | 'warning';
  reason: string;
}

export interface ChecklistSessionState {
  sessionId: string;
  runState: string;
  updateTime?: string;
  status?: 'running' | 'issue' | 'done' | 'idle';
  progress?: ChecklistSessionProgress;
  issue?: ChecklistSessionIssue | null;
}

export interface ChecklistApiResponse {
  state: ChecklistState;
  hints: ChecklistAutoHints;
  sessionStates?: Record<string, ChecklistSessionState>;
}
