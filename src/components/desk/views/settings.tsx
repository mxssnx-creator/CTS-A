import { REVERSAL_SOURCES } from "../../../../shared/cts-reversal/reversal.ts";
import {BlockPolicyFields} from "../../../../shared/cts-lastn/fields";
import {VolumeRatioSliders} from "../../../../shared/cts-volume/sliders.tsx";
import {PORTED_CATALOG,DEFAULT_TACTIC_SOURCES,DEFAULT_INVERSE_SOURCES} from "../../../../shared/cts-indications/catalog.ts";
import { DEFAULT_LOW_RANGE_SOURCES, LOW_RANGE_CATALOG } from "../../../../shared/cts-indications/low-range-catalog.ts";
import { DEFAULT_LOW_RANGE_GRID } from "../../../../shared/cts-indications/origin/indications/low-range.ts";
import { relateConfig, type RelateConfig } from "@/lib/desk/relate.ts";
import { RELATE_LABELS, RELATE_SOURCES } from "../../../../shared/cts-relate/policy.ts";
import { DEFAULT_PRICE_DISTANCE_GRID, STOP_BANDS } from "@/lib/desk/price-distance-grid";
import { STRATEGY_PROCESSING_RANGES } from "@/lib/desk/strategy-processing";
import { DEFAULT_PREHISTORY_HOURS, MAX_PREHISTORY_HOURS } from "../../../lib/desk/prehistory";
import { useEffect, useMemo, useState } from "react";
import { LAST_N_RESEARCH_NS, NEGATIVE_LAST_N_RESEARCH_NS } from "../../../lib/desk/last-n-progress";
import { Link } from "@tanstack/react-router";
import {
  BASE_EQUITY,
  bookStats,
  buildLanes,
  COST_STEPS,
  DEFAULT_THRESHOLDS,
  DESK,
  getBacktest,
  LAST_N_OPTIONS,
  LAST_N_STAGE_META,
  LAST_N_PROGRESS_META,
  LAST_N_PASS_META,
  lastNEval,
  ORDER_TYPES,
  paramBounds,
  paramKey,
  posSliceStats,
  RANGE_META,
  RANGE_TYPES,
  REPLAY_RANGES,
  replayBarsFor,
  STAGE_HOURS,
  AUTO_EVAL_HOURS,
  STAGE_META,
  STRATEGIES,
  STRATEGY_KINDS,
  TACTIC_META,
  TACTICS,
  UNIT_NOTIONAL,
  SL_OF_TP,
  TP_ATR_MIN,
  TP_ATR_MAX,
  slAtrOf,
  tpRatioOf,
  snapTpAtr,
  snapSlOfTp,
  SHORT_TP_ATR,
  SHORT_SL_OF_TP,
  SHORT_WINNER,
  DEFAULT_SHORT_MIN_TP_ATR,
  DEFAULT_SHORT_MIN_SL_OF_TP,
  snapShortTpAtr,
  snapShortSlOfTp,
  clampLiveShortProtect,
  formatShortRatio,
  SHORT_PROGRESS_INDICATIONS,
  DEFAULT_SHORT_PROGRESS,
  DEFAULT_INTERVAL_STRATEGY,
  INTERVAL_MINUTES_OPTIONS,
  EVAL_POS_NS,
  VALID_EXEC_NS,
  LIVE_DISABLE_NS,
  DEFAULT_LAST_N_PROGRESS,
  shortSlAtrOf,
  shortTpRatioOf,
  MICRO_TP_PCT,
  MINIMAL_TP_COST,
  MINIMAL_SL_OF_TP,
  MINIMAL_WINNER,
  MINIMAL_BLOCK,
  snapMinimalTpCost,
  snapMinimalSlOfTp,
  DEFAULT_BLOCK_VOLUME_RATIO,
  DEFAULT_OVERALL_BLOCK_VOLUME_RATIO,
  DEFAULT_SHARED_BLOCK_VOLUME_RATIO,
  DEFAULT_MAX_VOLUME_MULTIPLIER,
  BLOCK_MAX_VOLUME_MUL_MIN,
  BLOCK_MAX_VOLUME_MUL_MAX,
  BLOCK_VOLUME_RATIO_MIN,
  BLOCK_VOLUME_RATIO_MAX,
  BLOCK_SHARED_VOLUME_MIN,
  BLOCK_SHARED_VOLUME_MAX,
  volumeCoord,
  WARMUP,
  orderTypesForVenue,
  strategyMatchesKinds,
} from "@/lib/desk/engine";
import { useDesk } from "@/lib/desk/store";
import type { LastNStage, OrderTypeId, RangeType, TacticKind } from "@/lib/desk/types";
import { MAX_LIVE_NOTIONAL } from "@/lib/desk/feed";
import {
  TICKS_PER_HOUR,
  VST_BATCH_SIZE,
  VST_MAX_POSITIONS,
  VST_MAX_SYMBOLS,
  VST_RATE_BURST,
  VST_RATE_PER_SEC,
  VST_RATE_WINDOW,
  VST_TICK_MS,
  exchangeAsPositions,
  liveDeskBook,
  positionsAsTrades,
} from "@/lib/desk/vst";
import { fmtNum, fmtUsd } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, fmtPf, fmtWr, LastNChips, Panel, Pill, Segmented, StatLine } from "../widgets";
import { LiveBookStrip } from "../live-book-strip";
import { SystemPanel } from "../system-panel";
import { usePreserveScroll } from "@/lib/desk/live-ctx";
import { allPresets } from "@/lib/desk/presets";

const chip =
  "h-11 min-w-16 px-3 text-xs font-medium transition-colors duration-150 sm:h-8";
const chipOn = "bg-primary text-primary-fg";
const chipOff = "bg-surface-muted text-muted hover:text-fg";

const COST_SNAPS = [3, 6, 10, 15, 20, 25, 30] as const;

const SECTIONS = [
  { id: "presets", label: "Presets" },
  { id: "system", label: "System" },
  { id: "last-n", label: "Last N pos" },
  { id: "stages", label: "Stages" },
  { id: "playbook", label: "Playbook" },
  { id: "strategy", label: "Strategy" },
  { id: "pf-coords", label: "PF coords" },
  { id: "trailing", label: "Trailing" },
  { id: "axis", label: "Axis" },
  { id: "gates", label: "Gates" },
  { id: "tactics", label: "Protect" },
  { id: "short-progress", label: "Short Progress" },
  { id: "interval", label: "Interval" },
  { id: "block", label: "Block" },
  { id: "dca", label: "DCA" },
  { id: "indicators", label: "Indicators" },
  { id: "universe", label: "Universe" },
  { id: "volume", label: "Volume" },
  { id: "combos", label: "Combos" },
  { id: "replay", label: "Replay" },
  { id: "execution", label: "Execution" },
] as const;

const LAST_N_PRESETS: { id: string; label: string; hint: string; values: Record<LastNStage, number> }[] = [
  {
    id: "linked-10",
    label: "Linked N10",
    hint: "One window on every stage",
    values: { picks: 10, lanes: 10, last: 10, ongoing: 10, next: 10, combos: 10 },
  },
  {
    id: "linked-15",
    label: "Linked N15",
    hint: "Stage-eval last-N window",
    values: { picks: 15, lanes: 15, last: 15, ongoing: 15, next: 15, combos: 15 },
  },
  {
    id: "linked-20",
    label: "Linked N20",
    hint: "Deeper shared window",
    values: { picks: 20, lanes: 20, last: 20, ongoing: 20, next: 20, combos: 20 },
  },
  {
    id: "few-pos",
    label: "Few last+next",
    hint: "Last 3 / next 3, rest N10",
    values: { picks: 10, lanes: 10, last: 3, ongoing: 10, next: 3, combos: 10 },
  },
  {
    id: "tight",
    label: "Tight N5",
    hint: "Short evals on every stage",
    values: { picks: 5, lanes: 5, last: 5, ongoing: 5, next: 5, combos: 5 },
  },
  {
    id: "deep-combos",
    label: "Deep combos",
    hint: "Combo N50, positions N10",
    values: { picks: 10, lanes: 10, last: 10, ongoing: 10, next: 10, combos: 50 },
  },
];

function RangeKnob({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
  onCommit,
  ariaLabel,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (n: number) => string;
  onChange: (n: number) => void;
  onCommit?: () => void;
  ariaLabel: string;
}) {
  return (
    <Field label={`${label} ${format(value)}`}>
      <input
        aria-label={ariaLabel}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        className="h-11 sm:h-8"
      />
    </Field>
  );
}

const PF_COORD_SWITCHES = [
  ["hourKeep", "Hour keep", "Scratch a close that would drop this hour under PF 1.08. New orders stay queued."],
  ["bankWin", "Bank win", "Lock a green stop after the move clears cost and gives some back."],
  ["pairAdd", "Pair add", "Extra order when 2+ indications agree. Single lanes still arm."],
  ["laneCool", "Lane cool", "After 2 real losses, pause only that symbol × indication × tactic for the hour."],
  ["winAgain", "Win again", "Re-arm a winner, up to 4 times per symbol and side each hour."],
] as const;

function PfCoordPanel() {
  const pfCoords = useDesk((s) => s.pfCoords);
  const setPfCoords = useDesk((s) => s.setPfCoords);
  const hits = useDesk((s) => s.vst.pfCoordHits);
  return (
    <Panel title="PF coordinations">
      <p className="mb-3 text-sm text-muted">
        Each switch is independent. Hour keep is what stops a green hour from turning red. Bank win, pair add, lane cool and win again are what hold the ratio PF. Turn one off and the rest of the book keeps placing.
      </p>
      <div className="flex flex-wrap gap-1">
        {PF_COORD_SWITCHES.map(([key, label, hint]) => (
          <button
            key={key}
            type="button"
            title={hint}
            aria-pressed={pfCoords[key]}
            className={`${chip} ${pfCoords[key] ? chipOn : chipOff}`}
            onClick={() => setPfCoords({ [key]: !pfCoords[key] })}
          >
            {label} {pfCoords[key] ? "on" : "off"}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-subtle">
        Hits · pair {hits?.pair ?? 0} · bank {hits?.bank ?? 0} · again {hits?.again ?? 0} · cool {hits?.cool ?? 0} · scratch {hits?.scratch ?? 0}
      </p>
    </Panel>
  );
}

export function SettingsView() {
  usePreserveScroll();
  const lastN = useDesk((s) => s.lastN);
  const lastNs = useDesk((s) => s.lastNs);
  const lastNLinked = useDesk((s) => s.lastNLinked);
  const setLastN = useDesk((s) => s.setLastN);
  const setLastNStage = useDesk((s) => s.setLastNStage);
  const setLastNLinked = useDesk((s) => s.setLastNLinked);
  const setLastNConfig = useDesk((s) => s.setLastNConfig);
  const applyLastNAll = useDesk((s) => s.applyLastNAll);
  const symbol = useDesk((s) => s.symbol);
  const setSymbol = useDesk((s) => s.setSymbol);
  const strategyId = useDesk((s) => s.strategyId);
  const setStrategy = useDesk((s) => s.setStrategy);
  const tactic = useDesk((s) => s.tactic);
  const setTactic = useDesk((s) => s.setTactic);
  const rangeType = useDesk((s) => s.rangeType);
  const setRangeType = useDesk((s) => s.setRangeType);
  const setCostStep = useDesk((s) => s.setCostStep);
  const cost = useDesk((s) => s.costStep);
  const cfg = useDesk((s) => s.tacticConfig);
  const setCfg = useDesk((s) => s.setTacticConfig);
  const priceDistanceGrid = cfg.priceDistanceGrid ?? DEFAULT_PRICE_DISTANCE_GRID;
  const lowRangeGrid = cfg.lowRange ?? DEFAULT_LOW_RANGE_GRID;
  const relate = relateConfig(cfg.relate);
  const setRelate = (patch: Partial<RelateConfig>) => setCfg({ relate: relateConfig({ ...relate, ...patch }) });
  const [sourceSelectionError, setSourceSelectionError] = useState(false);
  const sourceGroup = (id: string) => id.startsWith("low-range-") ? "low-range"
    : id.startsWith("sig-trend-reversal-") ? "signals" : id.startsWith("trend-reversal-") ? "reversal" : "ported";
  const selectSources = (group: string, ids: string[]) => {
    const next = [...(cfg.indicationSourceIds ?? []).filter(id => sourceGroup(id) !== group), ...ids];
    setSourceSelectionError(next.length > 128);
    if (next.length <= 128) setCfg({ indicationSourceIds: next });
  };
  const applyLive = useDesk((s) => s.applyLiveConfig);
  const th = useDesk((s) => s.thresholds);
  const setTh = useDesk((s) => s.setThresholds);
  const symbolCount = useDesk((s) => s.symbolCount);
  const setSymbolCount = useDesk((s) => s.setSymbolCount);
  const orderType = useDesk((s) => s.orderType);
  const setOrderType = useDesk((s) => s.setOrderType);
  const enabledKinds = useDesk((s) => s.enabledKinds);
  const toggleKind = useDesk((s) => s.toggleKind);
  const comboOnly = useDesk((s) => s.comboOnlyPositive);
  const setComboOnly = useDesk((s) => s.setComboOnlyPositive);
  const comboTactic = useDesk((s) => s.comboTactic);
  const setComboTactic = useDesk((s) => s.setComboTactic);
  const comboRange = useDesk((s) => s.comboRange);
  const setComboRange = useDesk((s) => s.setComboRange);
  const replaySpeed = useDesk((s) => s.replaySpeed);
  const setReplaySpeed = useDesk((s) => s.setReplaySpeed);
  const replayIndex = useDesk((s) => s.replayIndex);
  const setReplayIndex = useDesk((s) => s.setReplayIndex);
  const replayPlaying = useDesk((s) => s.replayPlaying);
  const setReplayPlaying = useDesk((s) => s.setReplayPlaying);
  const replayRangeId = useDesk((s) => s.replayRangeId);
  const setReplayRangeId = useDesk((s) => s.setReplayRangeId);
  const liveTape = useDesk((s) => s.liveTape);
  const setLiveTape = useDesk((s) => s.setLiveTape);
  const resetSettings = useDesk((s) => s.resetSettings);
  const connections = useDesk((s) => s.connections);
  const params = useDesk((s) => s.strategyParams);
  const setParam = useDesk((s) => s.setStrategyParam);
  const resetParams = useDesk((s) => s.resetStrategyParams);
  const phase = useDesk((s) => s.vst.phase);
  const settingsRev = useDesk((s) => s.settingsRev);
  const settingsSource = useDesk((s) => s.settingsSource);
  const shortProgress = useDesk((s) => s.shortProgress);
  const setShortProgress = useDesk((s) => s.setShortProgress);
  const intervalStrategy = useDesk((s) => s.intervalStrategy);
  const setIntervalStrategy = useDesk((s) => s.setIntervalStrategy);
  const lastNProgress = useDesk((s) => s.lastNProgress);
  const setLastNProgress = useDesk((s) => s.setLastNProgress);
  const [stageWindowsDraft, setStageWindowsDraft] = useState(() => JSON.stringify(lastNProgress.stageBlocks ?? {}, null, 2));
  const [stageWindowsError, setStageWindowsError] = useState("");
  useEffect(() => setStageWindowsDraft(JSON.stringify(lastNProgress.stageBlocks ?? {}, null, 2)), [lastNProgress.stageBlocks]);
  const changeStageConfig = (patch: Parameters<typeof setLastNProgress>[0]) => {
    try { setLastNProgress(patch); setStageWindowsError(""); }
    catch (error) { setStageWindowsError(error instanceof Error ? error.message : "Invalid stage windows"); }
  };
  const evalHours = useDesk((s) => s.evalHours);
  const evalLastNs = useDesk((s) => s.evalLastNs);
  const setEvalHours = useDesk((s) => s.setEvalHours);
  const setEvalLastNs = useDesk((s) => s.setEvalLastNs);
  const hedgeMode = useDesk((s) => s.hedgeMode);
  const marginMode = useDesk((s) => s.marginMode);

  const minSizeRatio = useDesk((s) => s.minSizeRatio);
  const setLiveExec = useDesk((s) => s.setLiveExec);
  const runStageEval = useDesk((s) => s.runStageEval);
  const stageEval = useDesk((s) => s.stageEval);
  const blockCfg = useDesk((s) => s.blockConfig);
  const engineSize = useDesk((s) => s.vst.engineSizeFactor ?? 1);
  const blockExtra = useDesk((s) => s.vst.relVolumeFactor ?? 0);
  const setBlockCfg = useDesk((s) => s.setBlockConfig);
  const strategyToggles = useDesk((s) => s.strategyToggles);
  const setStrategyToggles = useDesk((s) => s.setStrategyToggles);
  const exchange = useDesk((s) => s.exchange);
  const activeConnId = useDesk((s) => s.activeConnId);
  const venueTypes = orderTypesForVenue(connections[0]?.venue ?? "bingx", connections[0]?.orderTypesEnabled);
  const activePresetId = useDesk((s) => s.activePresetId);
  const userPresets = useDesk((s) => s.userPresets);
  const applyPreset = useDesk((s) => s.applyPreset);
  const savePreset = useDesk((s) => s.savePreset);
  const deletePreset = useDesk((s) => s.deletePreset);
  const [presetName, setPresetName] = useState("");

  const playbooks = DESK.strategies.filter((s) => strategyMatchesKinds(s, enabledKinds));
  const active = STRATEGIES.find((s) => s.id === strategyId) ?? STRATEGIES[0]!;
  const dirty = Object.keys(params).some((k) => k.startsWith(active.id + ":"));
  const candles = DESK.candles[symbol] ?? [];
  const replayHours = REPLAY_RANGES.find((r) => r.id === replayRangeId)?.hours ?? 48;
  const replayMax = Math.max(0, replayBarsFor(replayHours) - 1);

  const live = useMemo(() => {
    const bt = getBacktest(strategyId, symbol);
    const picks = lastNEval(bt, lastNs.picks);
    const bookLive = liveDeskBook(useDesk.getState().vst, activeConnId, lastNs.last);
    const exPos = exchangeAsPositions(exchange);
    const closedAll = bookLive.last;
    const openAll = exPos.length ? exPos : bookLive.ongoing;
    const nextAll = bookLive.ongoing.slice(0, lastNs.next);
    const lastSlice = closedAll.slice(-lastNs.last);
    const ongoingSlice = openAll.slice(-lastNs.ongoing);
    const nextSlice = nextAll.slice(-lastNs.next);
    const last = posSliceStats(lastSlice);
    const ongoing = posSliceStats(ongoingSlice);
    const next = posSliceStats(nextSlice);
    const lanes = buildLanes(lastNs.lanes, cfg, th, symbol, enabledKinds);
    const book = bookStats(lastNs.lanes, cfg, th, symbol, enabledKinds);
    const vol = volumeCoord(bookLive.last.length ? positionsAsTrades(bookLive.last) : bt.trades.slice(-lastNs.picks));
    return {
      picks,
      last,
      ongoing,
      next,
      closedAll,
      openAll,
      nextAll,
      lastSlice,
      ongoingSlice,
      nextSlice,
      lanes,
      book,
      vol,
    };
  }, [strategyId, symbol, lastNs, cfg, th, enabledKinds, activeConnId, exchange]);

  const stageLive: Record<LastNStage, { count: string; extra: string }> = {
    picks: { count: `${live.picks.trades} trades`, extra: `PF ${fmtPf(live.picks.pf)} · WR ${fmtWr(live.picks.wr)}` },
    lanes: {
      count: `${live.lanes.filter((l) => l.status === "validated").length} val`,
      extra: `${live.lanes.filter((l) => l.status === "candidate").length} cand · ${live.lanes.filter((l) => l.status === "rejected").length} rej`,
    },
    last: {
      count: `${live.last.n} of ${live.closedAll.length} closed`,
      extra: `PF ${fmtPf(live.last.pf)} · net ${fmtUsd(live.last.net)}`,
    },
    ongoing: {
      count: `${live.ongoing.n} of ${live.openAll.length} open`,
      extra: `PF ${fmtPf(live.ongoing.pf)} · ${fmtUsd(live.ongoing.net)}`,
    },
    next: {
      count: `${live.nextSlice.length} of ${live.nextAll.length} next`,
      extra: `bias ${fmtUsd(live.next.net)}`,
    },
    combos: {
      count: `${live.book.positiveCombos.toLocaleString()} pos`,
      extra: `${live.book.totalCombos.toLocaleString()} tracks`,
    },
  };

  const pickStage = (stage: LastNStage, n: number) => {
    if (lastNLinked) setLastN(n as typeof lastN);
    else setLastNStage(stage, n as typeof lastN);
  };

  const pickTactic = (t: TacticKind) => {
    setTactic(t);
    applyLive();
  };
  const pickRange = (r: RangeType) => {
    setRangeType(r);
    applyLive();
  };

  const presetActive = LAST_N_PRESETS.find((p) =>
    LAST_N_STAGE_META.every((st) => lastNs[st.id] === p.values[st.id]),
  );

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-subtle">Desk</p>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Every gate, window and execution value. Changes sync to the engine, all views, and the
            live VST session — last-N can share one N or split by stage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Pill tone="up">synced · {settingsSource} · rev {settingsRev}</Pill>
          <Button size="sm" variant="secondary" className="h-11 sm:h-8" onClick={applyLive}>
            Apply to engine
          </Button>
          <Button size="sm" variant="secondary" className="h-11 sm:h-8" onClick={resetSettings}>
            Reset defaults
          </Button>
        </div>
      </div>

      <LiveBookStrip />

      <nav className="flex flex-wrap gap-1" aria-label="Settings sections">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="press inline-flex h-11 items-center bg-surface-muted px-3 text-xs font-medium text-muted transition-[transform,color] duration-150 ease-out hover:text-fg active:scale-[0.96] sm:h-8"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(s.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            {s.label}
          </a>
        ))}
      </nav>

      <div id="presets" className="scroll-mt-24">
        <Panel title="Setting presets">
        <p className="mb-3 text-sm text-muted">
          Built-in options plus your saved snapshots. Apply loads the full desk (tactics, Block, gates, universe) and syncs live.
        </p>
        <div className="flex flex-wrap gap-1">
          {allPresets(userPresets).map((p) => (
            <button
              key={p.id}
              type="button"
              className={`${chip} ${activePresetId === p.id ? chipOn : chipOff}`}
              onClick={() => applyPreset(p.id)}
              title={p.blurb}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            aria-label="Preset name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Name this setup"
            className="h-11 min-w-40 flex-1 bg-surface-muted px-3 text-sm sm:h-8"
          />
          <Button
            size="sm"
            className="h-11 sm:h-8"
            onClick={() => {
              savePreset(presetName);
              setPresetName("");
            }}
          >
            Save as preset
          </Button>
          {userPresets.some((p) => p.id === activePresetId) ? (
            <Button size="sm" variant="secondary" className="h-11 sm:h-8" onClick={() => deletePreset(activePresetId)}>
              Delete saved
            </Button>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-subtle">
          {allPresets(userPresets).find((p) => p.id === activePresetId)?.blurb || "No preset selected — current live values stay as-is until you apply or save."}
        </p>
        {allPresets(userPresets).some((p) => p.info) ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {allPresets(userPresets)
              .filter((p) => p.info)
              .map((p) => {
                const info = p.info!;
                const posOrd = info.orders > 0 ? info.positions / info.orders : 0;
                return (
                  <div key={p.id} className="border border-border bg-bg px-3 py-2">
                    <p className="text-xs font-semibold">{p.label}</p>
                    {info.evidenceStatus === "legacy-unverified" ? (
                      <p className="mt-1 text-xs text-muted">Historical estimate needs revalidation. Its PF and winning-hour figures predate the settlement correction.</p>
                    ) : null}
                    <p className="mt-1 text-[11px] leading-4 text-muted">
                      Positions are one per symbol and side. Orders count every partial on its own, not merged into the position.
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-x-4">
                      <StatLine k="Winning hours" v={`${(info.winHoursPct * 100).toFixed(0)}%`} />
                      <StatLine k="PF" v={info.pf.toFixed(3)} />
                      <StatLine k="DDT" v={`${info.ddt} ticks`} />
                      <StatLine k="Trades / hour" v={info.tradesPerHour.toFixed(0)} />
                      <StatLine k="Positions" v={info.positions.toFixed(2)} />
                      <StatLine k="Orders" v={info.orders.toFixed(1)} />
                      <StatLine k="Positions / orders" v={posOrd.toFixed(3)} />
                    </div>
                  </div>
                );
              })}
          </div>
        ) : null}
        </Panel>
      </div>

      <div id="system" className="scroll-mt-24">
        <SystemPanel
          combos={{ total: live.book.totalCombos, positive: live.book.positiveCombos }}
          lanes={{
            validated: live.lanes.filter((l) => l.status === "validated").length,
            candidates: live.lanes.filter((l) => l.status === "candidate").length,
          }}
        />
      </div>

      <Panel title="Desk values">
        <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 xl:grid-cols-4">
          <StatLine k="Settings sync" v={`${settingsSource} · rev ${settingsRev}`} />
          <StatLine k="Engine" v={phase} />
          <StatLine k="Strategy" v={active.name} />
          <StatLine k="Tactic" v={TACTIC_META[tactic].label} />
          <StatLine k="Range" v={RANGE_META[rangeType].label} />
          <StatLine k="Cost step" v={`${cost} · unit 0.12% eq`} />
          <StatLine k="Symbol" v={symbol} />
          <StatLine k="Symbol count" v={`${symbolCount} / ${VST_MAX_SYMBOLS}`} />
          <StatLine k="Order type" v={ORDER_TYPES.find((o) => o.id === orderType)?.label ?? orderType} />
          <StatLine k="Last N" v={lastNLinked ? `linked N${lastN}` : "independent"} />
          <StatLine k="Picks N" v={`N${lastNs.picks}`} />
          <StatLine k="Lane pos N" v={`N${lastNs.lanes}`} />
          <StatLine k="Last pos N" v={`N${lastNs.last}`} />
          <StatLine k="Ongoing pos N" v={`N${lastNs.ongoing}`} />
          <StatLine k="Next pos N" v={`N${lastNs.next}`} />
          <StatLine k="Combo N" v={`N${lastNs.combos}`} />
          <StatLine k="Overall PF" v={th.minPf.toFixed(2)} />
          <StatLine k="Base PF" v={(th.basePf ?? 1).toFixed(2)} />
          <StatLine k="Axis PF" v={(th.axisPf ?? 1.15).toFixed(2)} />
          <StatLine k="Block PF" v={(th.blockPf ?? 1.2).toFixed(2)} />
          <StatLine k="Max DD" v={`${(th.maxMdd * 100).toFixed(0)}%`} />
          <StatLine k="Min WR" v={`${(th.minWr * 100).toFixed(0)}%`} />
          <StatLine k="Min VF" v={th.minVf.toFixed(2)} />
          <StatLine k="Max DDT" v={`${th.maxDdt}h`} />
          <StatLine k="Trailing" v={`${cfg.trailingPct.toFixed(1)}%`} />
          <StatLine k="DCA" v="off" />
          <StatLine k="Axis" v={`${cfg.axisLevels} × ${cfg.axisSpacing.toFixed(1)}`} />
          <StatLine k="Stop ATR" v={`${cfg.slAtr.toFixed(2)} · TP/SL ${cfg.tpRatio.toFixed(2)}R`} />
          <StatLine k="Tape" v={liveTape ? "BingX live" : "Synthetic"} />
          <StatLine k="Types on" v={enabledKinds.map((k) => STRATEGY_KINDS.find((x) => x.id === k)?.label ?? k).join(" · ")} />
          <StatLine k="Combo filter" v={`${comboOnly ? "positive" : "all"} · ${comboTactic} · ${comboRange}`} />
          <StatLine k="Replay" v={`${replaySpeed}× · bar ${replayIndex}`} />
        </div>
      </Panel>

      <div id="last-n" className="scroll-mt-24">
        <Panel
          title="Last N pos evals"
          action={
            <Button size="sm" variant={lastNLinked ? "primary" : "secondary"} className="h-11 sm:h-8" onClick={() => setLastNLinked(!lastNLinked)}>
              {lastNLinked ? "Stages linked" : "Stages independent"}
            </Button>
          }
        >
          <p className="text-sm text-muted">
            {lastNLinked
              ? `One window (N${lastN}) for every stage. Unlink to set picks, lanes, last, ongoing, next and combos apart.`
              : "Each stage has its own closed-position window for evals and coordination. Header Last N still drives picks."}
          </p>

          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-subtle">Presets</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {LAST_N_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  title={p.hint}
                  aria-pressed={presetActive?.id === p.id}
                  onClick={() => setLastNConfig(p.values)}
                  className={`${chip} ${presetActive?.id === p.id ? chipOn : chipOff}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {lastNLinked ? (
            <div className="mt-4">
              <p className="text-xs font-medium uppercase tracking-wide text-subtle">Shared window</p>
              <div className="mt-2">
                <LastNChips name="Shared last N" value={lastN} onChange={(n) => applyLastNAll(n)} />
              </div>
            </div>
          ) : null}

          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {LAST_N_STAGE_META.map((st) => {
              const liveRow = stageLive[st.id];
              return (
                <div key={st.id} className="min-w-0 border border-border bg-bg px-3 py-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold">{st.label}</p>
                    <span className="font-mono text-xs tabular text-muted">N{lastNs[st.id]}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{st.blurb}</p>
                  <p className="mt-1 text-xs text-subtle">{st.usedFor}</p>
                  <div className="mt-2 font-mono text-xs tabular">
                    <span className="text-fg">{liveRow.count}</span>
                    <span className="text-muted"> · {liveRow.extra}</span>
                  </div>
                  <div className="mt-2">
                    <LastNChips name={st.label} value={lastNs[st.id]} onChange={(n) => pickStage(st.id, n)} />
                  </div>
                  {!lastNLinked ? (
                    <button
                      type="button"
                      className="mt-2 text-xs font-medium text-primary hover:underline"
                      onClick={() => applyLastNAll(lastNs[st.id] as typeof lastN)}
                    >
                      Apply N{lastNs[st.id]} to all stages
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-muted">
            Last / ongoing / next slices feed coordination on{" "}
            <Link to="/positions" className="font-medium text-primary hover:underline">
              Positions
            </Link>
            . Picks rank{" "}
            <Link to="/strategies" className="font-medium text-primary hover:underline">
              Strategies
            </Link>
            . Lane windows drive{" "}
            <Link to="/lanes" className="font-medium text-primary hover:underline">
              Lanes
            </Link>
            . Combo N feeds{" "}
            <Link to="/performance" className="font-medium text-primary hover:underline">
              Performance
            </Link>
            .
          </p>
        </Panel>
      </div>

      <div id="stages" className="scroll-mt-24">
        <Panel
          title="Auto-eval stages"
          action={
            <Button size="sm" className="h-11 sm:h-8" onClick={() => runStageEval()}>
              Run stages
            </Button>
          }
        >
          <p className="text-sm text-muted">
            Pre-historic full compute at {AUTO_EVAL_HOURS.join("/")}h plus per-symbol 100h. Independent coordinations per tactic, range,
            kind, last-N, and hour-of-day. Only performing symbols (100h PF) get new orders.
          </p>
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-subtle">Historic hours</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {AUTO_EVAL_HOURS.map((h) => {
                const on = evalHours.includes(h);
                return (
                  <button
                    key={h}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setEvalHours(on ? evalHours.filter((x) => x !== h) : [...evalHours, h])
                    }
                    className={`${chip} ${on ? chipOn : chipOff}`}
                  >
                    {STAGE_META.find((s) => s.hours === h)?.label ?? h} {h}h
                  </button>
                );
              })}
            </div>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-subtle">Progress last-N</p>
            <p className="mt-1 text-xs text-muted">
              Choose independent evaluation windows from 1 to 200 closes. Existing selections stay unchanged. Independent uses any passing window; Combined requires a majority; Parallel allows either. Overall requires two passing processing modes. The optional recent-loss filter uses the same exact configuration's net returns and pauses new entries only.
              Primaries Eval {LAST_N_PROGRESS_META[0]!.n} · Valid {LAST_N_PROGRESS_META[1]!.n} · Disable {LAST_N_PROGRESS_META[2]!.n}.
              Settings grid stays full. Live uses coordinated windows, types and combinations that actually pass — not a complete parallel sweep.
            </p>
            <div className="mt-2 flex flex-wrap gap-1">
              {LAST_N_PASS_META.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={lastNProgress.mode === m.id}
                  title={m.blurb}
                  className={`${chip} ${lastNProgress.mode === m.id ? chipOn : chipOff}`}
                  onClick={() => setLastNProgress({ mode: m.id })}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={lastNProgress.parallelStack}
                className={`${chip} ${lastNProgress.parallelStack ? chipOn : chipOff}`}
                onClick={() => setLastNProgress({ parallelStack: !lastNProgress.parallelStack })}
              >
                {lastNProgress.parallelStack ? "Stack extra vol" : "No extra stack"}
              </button>
              <button
                type="button"
                className={`${chip} ${chipOff}`}
                onClick={() => changeStageConfig({ ...DEFAULT_LAST_N_PROGRESS, blocks: undefined,
                  stageLongModes: undefined, stageBlocks: undefined, policies: undefined, negativeFilter: undefined })}
              >
                Reset last-N
              </button>
            </div>
            <div className="mt-3">
              <p className="mb-1 text-[11px] uppercase tracking-widest text-subtle">Base eval</p>
              <div className="flex flex-wrap gap-1">
                <BlockPolicyFields value={lastNProgress.blocks} onChange={blocks=>changeStageConfig({
                  blocks, ...(!blocks?.long || !(blocks.short || blocks.minimal) ? { stageLongModes: undefined } : {}),
                  ...(!blocks ? { stageBlocks: undefined } : {}),
                })}/>
                {!!lastNProgress.blocks?.long && !!(lastNProgress.blocks.short || lastNProgress.blocks.minimal) && <>
                  <button type="button" className={chip} aria-pressed={!!lastNProgress.stageLongModes}
                    onClick={() => changeStageConfig({ stageLongModes: lastNProgress.stageLongModes ? undefined : {
                      main: "both", real: "both", exec: "both",
                    } })}>Independent Base-to-Exec Long lanes</button>
                  {lastNProgress.stageLongModes && (["main", "real", "exec"] as const).map(stage => {
                    const modes = lastNProgress.stageLongModes!;
                    return <label key={stage} className="text-xs">{stage.toUpperCase()} Long <select
                      value={modes[stage]} onChange={event => changeStageConfig({ stageLongModes: {
                        ...modes, [stage]: event.target.value as typeof modes[typeof stage],
                      } })}>
                      <option value="both">Both</option><option value="inherit">Base Long</option><option value="none">Without Long</option>
                    </select></label>;
                  })}
                </>}
                {[...new Set([...EVAL_POS_NS,...LAST_N_RESEARCH_NS,...lastNProgress.evalNs])].sort((a,b)=>a-b).map((n) => {
                  const on = lastNProgress.evalNs.includes(n);
                  return (
                    <button
                      key={`e${n}`}
                      type="button"
                      aria-pressed={on}
                      className={`${chip} ${on ? chipOn : chipOff}`}
                      onClick={() =>
                        setLastNProgress({
                          evalNs: on ? lastNProgress.evalNs.filter((x) => x !== n) : [...lastNProgress.evalNs, n],
                        })
                      }
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
              {lastNProgress.blocks && <label className="mt-2 block text-xs">
                Independent Main, Real and Exec windows (JSON arrays of complete block policies)
                <textarea aria-label="Independent stage windows" aria-invalid={!!stageWindowsError}
                  className="block w-full rounded border bg-transparent p-2 font-mono" rows={4} value={stageWindowsDraft}
                  onChange={event => setStageWindowsDraft(event.target.value)}
                  onBlur={() => {
                    try {
                      const value = JSON.parse(stageWindowsDraft);
                      if (!value || typeof value !== "object" || Array.isArray(value))
                        throw new Error("Stage windows must be a map of stage names to arrays");
                      setLastNProgress({ stageBlocks: Object.keys(value).length ? value : undefined });
                      setStageWindowsError("");
                    } catch (error) {
                      setStageWindowsError(error instanceof Error ? error.message : "Invalid stage windows");
                    }
                  }}/>
                {stageWindowsError && <span role="alert">{stageWindowsError}</span>}
              </label>}
            </div>
            <div className="mt-3">
              <p className="mb-1 text-[11px] uppercase tracking-widest text-subtle">Valid execute</p>
              <div className="flex flex-wrap gap-1">
                {[...new Set([...VALID_EXEC_NS,...LAST_N_RESEARCH_NS,...lastNProgress.validNs])].sort((a,b)=>a-b).map((n) => {
                  const on = lastNProgress.validNs.includes(n);
                  return (
                    <button
                      key={`v${n}`}
                      type="button"
                      aria-pressed={on}
                      className={`${chip} ${on ? chipOn : chipOff}`}
                      onClick={() =>
                        setLastNProgress({
                          validNs: on ? lastNProgress.validNs.filter((x) => x !== n) : [...lastNProgress.validNs, n],
                        })
                      }
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-3">
              <p className="mb-1 text-[11px] uppercase tracking-widest text-subtle">Disable</p>
              <div className="flex flex-wrap gap-1">
                {[...new Set([...LIVE_DISABLE_NS,...NEGATIVE_LAST_N_RESEARCH_NS,...lastNProgress.disableNs])].sort((a,b)=>a-b).map((n) => {
                  const on = lastNProgress.disableNs.includes(n);
                  return (
                    <button
                      key={`d${n}`}
                      type="button"
                      aria-pressed={on}
                      className={`${chip} ${on ? chipOn : chipOff}`}
                      onClick={() =>
                        setLastNProgress({
                          disableNs: on ? lastNProgress.disableNs.filter((x) => x !== n) : [...lastNProgress.disableNs, n],
                        })
                      }
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="mt-3 space-y-2">
              <button type="button" aria-pressed={!!lastNProgress.negativeFilter} className={`${chip} ${lastNProgress.negativeFilter?chipOn:chipOff}`}
                onClick={()=>setLastNProgress({negativeFilter:lastNProgress.negativeFilter?undefined:{windows:[3,5],mode:"all",maxPf:1}})}>
                Recent-loss filter {lastNProgress.negativeFilter?"on":"off"}
              </button>
              {lastNProgress.negativeFilter && <>
                <div className="flex flex-wrap gap-1">{NEGATIVE_LAST_N_RESEARCH_NS.map(n=>{
                  const f=lastNProgress.negativeFilter!,on=f.windows.includes(n);
                  return <button key={n} type="button" aria-pressed={on} disabled={on&&f.windows.length===1}
                    className={`${chip} ${on?chipOn:chipOff}`} onClick={()=>setLastNProgress({negativeFilter:{...f,windows:on?f.windows.filter(x=>x!==n):[...f.windows,n]}})}>{n}</button>;
                })}</div>
                <label className="block text-xs">Pause when <select value={lastNProgress.negativeFilter.mode} className="rounded border border-line bg-panel p-1"
                  onChange={e=>setLastNProgress({negativeFilter:{...lastNProgress.negativeFilter!,mode:e.target.value as "any"|"all"}})}>
                  <option value="any">any selected window is negative</option><option value="all">all selected windows are negative</option>
                </select></label>
                <p className="text-xs text-muted">Each selected loss window needs its full N closes. Missing returns remain unknown.</p>
              </>}
            </div>
            <div className="mt-3 max-w-sm">
              <RangeKnob
                label="Parallel vol ratio"
                value={lastNProgress.parallelVolRatio}
                min={1}
                max={2}
                step={0.05}
                format={(n) => `×${n.toFixed(2)}`}
                onChange={(n) => setLastNProgress({ parallelVolRatio: n })}
                ariaLabel="Parallel last-N extra volume ratio"
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {lastNProgress.mode} · eval {lastNProgress.evalNs.join("/")} · valid {lastNProgress.validNs.join("/")} · disable {lastNProgress.disableNs.join("/")}
              {lastNProgress.mode === "parallel" && lastNProgress.parallelStack ? ` · stack ×${lastNProgress.parallelVolRatio.toFixed(2)}` : ""}
            </p>
          </div>
          {stageEval ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {stageEval.stages.map((s) => (
                <Pill key={`${s.id}:${s.hours}`} tone={s.ok ? "up" : "neutral"}>
                  {s.id} {s.hours}h · PF {s.recorded !== true ? "—" : s.pf.toFixed(2)}
                  {` · lane avg ${s.recorded === true ? s.pfAvg?.toFixed(2) ?? "—" : "—"} · ${s.effective}/${s.valid} eff/valid`}
                </Pill>
              ))}
              <Pill tone={stageEval.mirrored ? "up" : "neutral"}>
                {stageEval.mirrored ? "Mirrored live" : "Not mirrored"}
              </Pill>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted">
              Run stages to compute pre / mid / end and progress last-N Eval {LAST_N_PROGRESS_META[0]!.n} / Valid {LAST_N_PROGRESS_META[1]!.n} / Disable {LAST_N_PROGRESS_META[2]!.n}.
            </p>
          )}
        </Panel>
      </div>

      <div id="playbook" className="scroll-mt-24">
        <Panel title="Playbook">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Symbol">
              <select
                aria-label="Symbol"
                className="h-11 border border-border bg-surface px-2 text-sm sm:h-8"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
              >
                {DESK.symbols.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.base} · {s.id}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Strategy">
              <select
                aria-label="Strategy"
                className="h-11 border border-border bg-surface px-2 text-sm sm:h-8"
                value={strategyId}
                onChange={(e) => setStrategy(e.target.value)}
              >
                {playbooks.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={`Cost step ${cost} · ${COST_STEPS[0]}–${COST_STEPS[COST_STEPS.length - 1]}`}>
              <input
                aria-label="Position cost step"
                type="range"
                min={COST_STEPS[0]}
                max={COST_STEPS[COST_STEPS.length - 1]}
                value={cost}
                onChange={(e) => setCostStep(Number(e.target.value))}
                className="h-11 sm:h-8"
              />
            </Field>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-muted">Cost snaps</span>
              <div className="flex flex-wrap gap-1">
                {COST_SNAPS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={cost === n}
                    onClick={() => setCostStep(n)}
                    className={`${chip} min-w-11 ${cost === n ? chipOn : chipOff}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-subtle">Tactic · live</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {TACTICS.filter((t) => t !== "dca").map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={tactic === t}
                    title={TACTIC_META[t].blurb}
                    onClick={() => pickTactic(t)}
                    className={`${chip} ${tactic === t ? chipOn : chipOff}`}
                  >
                    {TACTIC_META[t].label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">{TACTIC_META[tactic].blurb}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-subtle">Range type · {RANGE_TYPES.length}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {RANGE_TYPES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={rangeType === r}
                    title={RANGE_META[r].blurb}
                    onClick={() => pickRange(r)}
                    className={`${chip} ${rangeType === r ? chipOn : chipOff}`}
                  >
                    {RANGE_META[r].label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">{RANGE_META[rangeType].blurb}</p>
            </div>
          </div>
        </Panel>
      </div>

      <div id="strategy" className="scroll-mt-24">
        <Panel title="Strategy · enable / disable">
          <p className="mb-3 text-sm text-muted">
            Independent live switches. <strong>Normal</strong> is always calculated as the relation
            base even when live is off. Trailing off also drops trailing overlay on Axis/Block.
            Block Active only executes legs that were actually volume-adjusted.
          </p>
          <div className="flex flex-wrap gap-1">
            {(
              [
                ["normal", "Normal", "General unadjusted lanes — calc always, live optional"],
                ["trailing", "Trailing", "Base trailing set and overlay on other strategies"],
                ["axis", "Axis", "Mean-reversion axis lanes"],
                ["block", "Block", "Volume-adjust on last-N / overall"],
                ["dca", "DCA", "DCA ladders — live off by default"],
              ] as const
            ).map(([key, label, hint]) => (
              <button
                key={key}
                type="button"
                title={hint}
                aria-pressed={strategyToggles[key]}
                className={`${chip} ${strategyToggles[key] ? chipOn : chipOff}`}
                onClick={() => setStrategyToggles({ [key]: !strategyToggles[key] })}
              >
                {label} {strategyToggles[key] ? "on" : "off"}
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-2" aria-label="Strategy processing per Coordination and Range">
            <p className="text-xs text-subtle">Coordination / Range · Normal off keeps calculations for Axis, Block and DCA. Plain Trailing also requires Normal. Both overall and range switches must be on.</p>
            {STRATEGY_PROCESSING_RANGES.map((range) => (
              <div key={range} className="flex flex-wrap items-center gap-3">
                <span className="w-28 text-xs capitalize">{range === "low-range" ? "Low-Range" : range}</span>
                {(["normal", "trailing"] as const).map((key) => {
                  const configured = strategyToggles.ranges?.[range]?.[key];
                  const setProcessing = (enabled: boolean | undefined) => setStrategyToggles({
                    ranges: { ...strategyToggles.ranges, [range]: { ...strategyToggles.ranges?.[range], [key]: enabled } },
                  });
                  return (
                    <label key={key} className="flex items-center gap-2 text-xs capitalize">
                      {range === "low-range" ? (
                        <select aria-label={`Low-Range ${key} processing`} className="rounded border bg-background px-1 py-0.5"
                          value={configured === undefined ? "inherit" : configured ? "on" : "off"}
                          onChange={(event) => setProcessing(event.target.value === "inherit" ? undefined : event.target.value === "on")}>
                          <option value="inherit">Inherit tier</option>
                          <option value="on">On</option>
                          <option value="off">Off</option>
                        </select>
                      ) : (
                        <input type="checkbox" aria-label={`${range} ${key} processing`} checked={configured !== false}
                          onChange={(event) => setProcessing(event.target.checked)} />
                      )}
                      {key}
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-subtle">
            Live: {strategyToggles.normal ? "Normal lanes" : "no general lanes"}
            {strategyToggles.trailing ? " · Trailing overlay" : " · no trailing"}
            {strategyToggles.axis ? " · Axis" : ""}
            {strategyToggles.block ? " · Block" : ""}
            {strategyToggles.dca ? " · DCA" : " · DCA calc-only"}
          </p>
        </Panel>
      </div>

      <Panel title="Relational volume · Indications"><VolumeRatioSliders overall value={cfg.relationalVolumeRatios} onChange={v=>setCfg({relationalVolumeRatios:v})} buckets={{indicationTypes:['trend','trend-reversal','signals','break','active','direction','move','rsi','bollinger','sar','macd','ema','tactic','inverse','low-range'],indications:cfg.indicationSourceIds??[]}}/></Panel>
      <Panel title="Relational volume · Strategies / Ranges"><VolumeRatioSliders value={cfg.relationalVolumeRatios} onChange={v=>setCfg({relationalVolumeRatios:v})} buckets={{strategies:['normal','trailing','axis','block','dca'],ranges:[...STRATEGY_PROCESSING_RANGES]}}/></Panel>
      <Panel title="Tactic & Inverse indications"><p className="mb-3 text-sm text-muted">Independent CTS-A-O sources: DCA decline / recovery levels and Inverse before entry. Every source keeps its own configuration, costs, Last-N and execution proof. Closed OHLCV is required.</p>
        <button type="button" className={chip} onClick={() => selectSources("ported", [...DEFAULT_TACTIC_SOURCES, ...DEFAULT_INVERSE_SOURCES])}>Prepare Tactic + Inverse sources</button>
        <label className="mt-3 block text-xs">Independent source configurations<select multiple size={8} className="mt-2 w-full rounded border bg-bg p-2" aria-label="Tactic and Inverse source configurations" value={cfg.indicationSourceIds??[]} onChange={event => selectSources("ported", Array.from(event.target.selectedOptions, option => option.value))}>{PORTED_CATALOG.map(s=><option key={s.id} value={s.id}>{s.label} · {s.id}</option>)}</select></label>
      </Panel>
      <Panel title="Trend-Reversal">
        <p className="mb-3 text-sm text-muted">Choose completed one-minute sources. Signals versions keep separate configuration and Last-N evidence.</p>
        {(["reversal", "signals"] as const).map(group => <label key={group} className="mt-3 block text-xs">
          {group === "reversal" ? "Ordinary Trend-Reversal sources" : "Independent Signals sources"}
          <select multiple size={6} className="mt-2 w-full rounded border bg-bg p-2"
            value={(cfg.indicationSourceIds ?? []).filter(id => sourceGroup(id) === group)}
            onChange={event => selectSources(group, Array.from(event.target.selectedOptions, option => option.value))}>
            {REVERSAL_SOURCES.map(source => <option key={source.id} value={group === "signals" ? `sig-${source.id}` : source.id}>{source.label}</option>)}
          </select>
        </label>)}
      </Panel>
      <Panel title="Low-Range indications">
        <p className="mb-3 text-sm text-muted">Closed one-minute setups for the Micro, Minimal and Short coordinations. Each source uses its own direction and configuration history. Up to 128 imported sources can be enabled across these two panels.</p>
        <button type="button" className={chip} onClick={() => selectSources("low-range", DEFAULT_LOW_RANGE_SOURCES)}>Prepare Low-Range sources</button>
        <label className="mt-3 block text-xs">Low-Range sources
          <select multiple size={7} className="mt-2 w-full rounded border bg-bg p-2" value={cfg.indicationSourceIds ?? []}
            onChange={event => selectSources("low-range", Array.from(event.target.selectedOptions, option => option.value))}>
            {LOW_RANGE_CATALOG.map(source => <option key={source.id} value={source.id}>{source.label}</option>)}
          </select>
        </label>
        {sourceSelectionError && <p role="alert" className="mt-2 text-xs text-red-500">Choose 128 imported sources or fewer.</p>}
      </Panel>
      <div id="pf-coords" className="scroll-mt-24">
        <PfCoordPanel />
      </div>
      <Panel title="Relate">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={relate.enabled} onChange={event => setRelate({ enabled: event.target.checked })} />
          Increase allocation on qualified post-Base Sets
        </label>
        {relate.enabled && <>
          <p className="mt-2 text-xs text-muted">After a settled loss, the next order is 2.5× that losing position by default, and compounds from the size actually used. A win or flat close resets the step. The multiple is applied to the queued quantity.</p>
          <label className="mt-3 grid gap-1 text-xs">Relation scope
            <select className="rounded border bg-bg p-2" value={relate.scope}
              onChange={event => setRelate({ scope: event.target.value === "overall" ? "overall" : "set" })}>
              <option value="set">Exact Set</option><option value="overall">Overall · all relations</option>
            </select>
          </label>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {([
              ["steps", "Maximum loss steps", 2, 15, 1],
              ["activeStep", "Relate Active positions to skip", 0, Math.min(relate.steps, 6), 1],
              ["recoveryMinTrades", "Minimum completed trials at the same loss step", 6, relate.lastN, 1],
              ["recoveryMaxDrawdownRatio", "Maximum recovery drawdown / gross profit", .01, 1, .01],
              ["lossVolumeMultiplier", "Volume multiple of the previous losing position", 1, 8, .1],
              ["lastN", "Recent closes", 60, 250, 1],
              ["minTrades", "Minimum closes", 60, relate.lastN, 1],
              ["minPF", "Minimum return PF", 1.01, 10, .01],
              ["maxMultiplier", "Maximum allocation multiple", 1, 8, .1],
            ] as const).map(([key, label, min, max, step]) => <label key={key} className="grid gap-1 text-xs">
              {label}<input className="rounded border bg-bg p-2" type="number" min={min} max={max} step={step}
                defaultValue={relate[key]} key={String(relate[key])}
                onBlur={event => { if (Number.isFinite(event.target.valueAsNumber)) setRelate({ [key]: event.target.valueAsNumber }); }} />
            </label>)}
            {RELATE_SOURCES.filter(source => relate.scope === "overall" || source === "config").map(source => (
              <label key={source} className="grid gap-1 text-xs">{RELATE_LABELS[source]} volume factor
                <input className="rounded border bg-bg p-2" type="number" min={0} max={8} step={.1}
                  value={relate.volumeFactors?.[source] ?? 1} onChange={event => {
                    if (Number.isFinite(event.target.valueAsNumber))
                      setRelate({ volumeFactors: { ...relate.volumeFactors, [source]: event.target.valueAsNumber } });
                  }} />
              </label>
            ))}
          </div>
        </>}
      </Panel>

      <div id="trailing" className="scroll-mt-24">
        <Panel title="Trailing">
          <p className="mb-3 text-sm text-muted">
            When on, trailing configs run in the base set and as overlay on Axis/Block. When off,
            trailing is unused everywhere (including other strategies).
          </p>
          <div className="mb-3 flex flex-wrap gap-1">
            <button
              type="button"
              className={`${chip} ${strategyToggles.trailing ? chipOn : chipOff}`}
              onClick={() => setStrategyToggles({ trailing: !strategyToggles.trailing })}
            >
              Trailing {strategyToggles.trailing ? "on" : "off"}
            </button>
            <label>Maximum SL / TP ratio
              <input type="number" min={0.01} max={5} step={0.01} value={priceDistanceGrid.maxStopLossRatio ?? 2.5}
                onChange={event => {const value = event.currentTarget.valueAsNumber;
                  if (value > 0 && value <= 5) setCfg({priceDistanceGrid:{...priceDistanceGrid, maxStopLossRatio:value}});}} />
            </label>
            {(["short", "long"] as const).map(band => {
              const spec = STOP_BANDS[band];
              const selected = priceDistanceGrid.fixedSlBands?.[band] ?? spec.stops;
              return <fieldset key={band}><legend>Fixed SL for TP {spec.minTpPct}–{spec.maxTpPct}%</legend>
                {spec.stops.map(value => <button type="button" key={value} aria-pressed={selected.includes(value)}
                  className={`${chip} ${selected.includes(value) ? chipOn : chipOff}`}
                  onClick={() => setCfg({priceDistanceGrid:{...priceDistanceGrid, enabled:true, fixedSlBands:{
                    ...priceDistanceGrid.fixedSlBands, [band]:selected.includes(value) ? selected.filter(v => v !== value) : [...selected,value]}}})}>{value.toFixed(1)}%</button>)}</fieldset>;
            })}
            <button
              type="button"
              aria-pressed={lowRangeGrid.enabled}
              className={`${chip} ${lowRangeGrid.enabled ? chipOn : chipOff}`}
              onClick={() => setCfg({ lowRange: { ...lowRangeGrid, enabled: !lowRangeGrid.enabled } })}
            >
              Cost-aware Low-Range {lowRangeGrid.enabled ? "on" : "off"}
            </button>
          </div>
          <p className="mb-3 text-xs text-subtle">
            Trailing price gaps · {priceDistanceGrid.trailPcts.length} gaps
            (0.2–2.6%) · fixed and dynamic trailing are separate evaluation lanes. Existing saved desks remain off until enabled.
          </p>
          <p className="mb-3 text-xs text-subtle">
            Low-Range cost cells: {lowRangeGrid.steps.length} target steps · {lowRangeGrid.slRatios.length} stop ratios · {lowRangeGrid.trailRatios.length} trailing ratios · fixed/dynamic trailing are independent. Existing saved desks remain off until enabled.
          </p>
          <div className={`grid gap-4 sm:grid-cols-2 ${strategyToggles.trailing ? "" : "opacity-50"}`}>
            <label className="grid items-center gap-2 text-sm">
              Trailing distance
              <select className="rounded border bg-bg p-2" value={cfg.trailingDistance ?? "dynamic"}
                onChange={event => setCfg({ trailingDistance: event.target.value === "fixed" ? "fixed" : "dynamic" })}>
                <option value="dynamic">Dynamic peak giveback</option>
                <option value="fixed">Fixed distance from entry setup</option>
              </select>
            </label>
            <RangeKnob
              label="Trailing (peak giveback)"
              value={cfg.trailingPct}
              min={1.4}
              max={1.5}
              step={0.1}
              format={(n) => `${n.toFixed(1)}%`}
              onChange={(n) => setCfg({ trailingPct: n })}
              onCommit={applyLive}
              ariaLabel="Trailing percent"
            />
          </div>
        </Panel>
      </div>

      <div id="axis" className="scroll-mt-24">
        <Panel title="Axis">
          <p className="mb-3 text-sm text-muted">Independent mean-reversion. Trailing overlay applies only if Trailing is on.</p>
          <div className="mb-3 flex flex-wrap gap-1">
            <button
              type="button"
              className={`${chip} ${strategyToggles.axis ? chipOn : chipOff}`}
              onClick={() => setStrategyToggles({ axis: !strategyToggles.axis })}
            >
              Axis {strategyToggles.axis ? "on" : "off"}
            </button>
          </div>
          <div className={`grid gap-4 sm:grid-cols-2 ${strategyToggles.axis ? "" : "opacity-50"}`}>
            <RangeKnob
              label="Axis spacing (ATR)"
              value={cfg.axisSpacing}
              min={0.2}
              max={2}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => setCfg({ axisSpacing: n })}
              onCommit={applyLive}
              ariaLabel="Axis spacing"
            />
            <RangeKnob
              label="Axis levels"
              value={cfg.axisLevels}
              min={2}
              max={8}
              step={1}
              format={(n) => String(Math.round(n))}
              onChange={(n) => setCfg({ axisLevels: Math.round(n) })}
              onCommit={applyLive}
              ariaLabel="Axis levels"
            />
            <RangeKnob
              label="Axis volume vs normal"
              value={cfg.axisPartialRatio ?? 3}
              min={0.5}
              max={4}
              step={0.1}
              format={(n) => `${n.toFixed(1)}×`}
              onChange={(n) => setCfg({ axisPartialRatio: n })}
              onCommit={applyLive}
              ariaLabel="Axis volume vs a normal position"
            />
          </div>
        </Panel>
      </div>

      <div id="gates" className="scroll-mt-24">
        <Panel
          title="Gates"
          action={
            <button
              type="button"
              className="h-11 border border-border px-3 text-xs font-medium hover:bg-surface-muted sm:h-8"
              onClick={() => setTh({ ...DEFAULT_THRESHOLDS })}
            >
              Reset gates
            </button>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-medium">PF per target step
              <select className="mt-2 h-9 w-full border border-border bg-surface px-2"
                value={cfg.stepPf?.enabled === false ? "off" : "on"}
                onChange={(e) => setCfg({ stepPf: { ratio: 0.2, max: 2, ...cfg.stepPf, enabled: e.target.value === "on" } })}>
                <option value="on">Enabled</option><option value="off">Lane floors only</option>
              </select>
              <span className="mt-1 block text-muted">Uses known price-percent targets and Minimal cost steps; stricter lane floors remain.</span>
            </label>
            <RangeKnob label="Micro minimum SL (% of entry)" value={cfg.microMinSlDistancePct ?? .1} min={0} max={10} step={.01}
              format={(n) => `${n.toFixed(2)}%`} ariaLabel="Micro minimum stop distance"
              onChange={(n) => setCfg({ microMinSlDistancePct: n })} />
            <RangeKnob label="Micro minimum trailing gap (% of entry)" value={cfg.microMinTrailDistancePct ?? .05} min={0} max={10} step={.01}
              format={(n) => `${n.toFixed(2)}%`} ariaLabel="Micro minimum trailing gap"
              onChange={(n) => setCfg({ microMinTrailDistancePct: n })} />
            <RangeKnob label="Minimum SL above costs (%)" value={cfg.minSlDistancePct ?? 0.1} min={0.1} max={1} step={0.1}
              format={(n) => `${n.toFixed(1)}%`} ariaLabel="Minimum initial stop distance above costs"
              onChange={(n) => setCfg({ minSlDistancePct: n })} />
            <RangeKnob label="Step PF ratio" value={cfg.stepPf?.ratio ?? 0.2} min={0.1} max={1.5} step={0.05}
              format={(n) => n.toFixed(2)} ariaLabel="Step profit factor ratio"
              onChange={(n) => setCfg({ stepPf: { enabled: true, max: 2, ...cfg.stepPf, ratio: n } })} />
            <RangeKnob label="Auto PF ratio" value={cfg.stepPf?.autoPfRatio ?? 4} min={1} max={10} step={1}
              format={(n) => n.toFixed(0)} ariaLabel="Auto profit factor ratio"
              onChange={(n) => setCfg({ stepPf: { enabled: true, ratio: 0.2, max: 2, ...cfg.stepPf, autoPfRatio: n } })} />
            <RangeKnob label="Step PF maximum" value={cfg.stepPf?.max ?? 2} min={1} max={2} step={0.05}
              format={(n) => n.toFixed(2)} ariaLabel="Step profit factor maximum"
              onChange={(n) => setCfg({ stepPf: { enabled: true, ratio: 0.2, ...cfg.stepPf, max: n } })} />
            <RangeKnob
              label="Overall PF"
              value={th.minPf}
              min={1}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ minPf: n })}
              onCommit={applyLive}
              ariaLabel="Overall profit factor"
            />
            <RangeKnob
              label="Base PF"
              value={th.basePf ?? 1}
              min={0.8}
              max={2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ basePf: n })}
              onCommit={applyLive}
              ariaLabel="Base profit factor for general configs"
            />
            <RangeKnob
              label="Axis PF"
              value={th.axisPf ?? 1.15}
              min={0.9}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ axisPf: n })}
              onCommit={applyLive}
              ariaLabel="Axis profit factor"
            />
            <RangeKnob
              label="Block PF"
              value={th.blockPf ?? 1.2}
              min={0.9}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => {
                setTh({ blockPf: n });
                setBlockCfg({ liveDisableMinPf: n, minRelPf: n });
              }}
              onCommit={applyLive}
              ariaLabel="Block profit factor"
            />
            <RangeKnob
              label="Short overall PF"
              value={th.shortPf ?? 0.95}
              min={0.6}
              max={2.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ shortPf: n })}
              onCommit={applyLive}
              ariaLabel="Short-range overall profit factor"
            />
            <RangeKnob
              label="Short base PF"
              value={th.shortBasePf ?? 0.7}
              min={0.5}
              max={1.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ shortBasePf: n })}
              onCommit={applyLive}
              ariaLabel="Short-range base profit factor"
            />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <RangeKnob
              label="Max DD"
              value={th.maxMdd}
              min={0.08}
              max={0.45}
              step={0.01}
              format={(n) => `${(n * 100).toFixed(0)}%`}
              onChange={(n) => setTh({ maxMdd: n })}
              ariaLabel="Maximum drawdown"
            />
            <RangeKnob
              label="Min WR"
              value={th.minWr}
              min={0.3}
              max={0.7}
              step={0.01}
              format={(n) => `${(n * 100).toFixed(0)}%`}
              onChange={(n) => setTh({ minWr: n })}
              ariaLabel="Minimum win rate"
            />
            <RangeKnob
              label="Min volume factor"
              value={th.minVf}
              min={1.05}
              max={1.4}
              step={0.01}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ minVf: n })}
              ariaLabel="Minimum volume factor"
            />
            <RangeKnob
              label="Max DDT"
              value={th.maxDdt}
              min={8}
              max={36}
              step={1}
              format={(n) => `${n}h`}
              onChange={(n) => setTh({ maxDdt: n })}
              ariaLabel="Maximal drawdown time"
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            Overall PF is the live default (trailing / hybrid / symbols). Base PF validates general
            configs before Axis / Block overlays (default 1.1). Axis PF (1.5) and Block PF (1.6) are
            independent and can sit below Overall. Raise Overall to lift the default book; Axis and
            Block keep their own floors. A lane is live-positive only if its PF, MDD, WR, volume
            factor (≥ 1.05) and drawdown time all clear. Position sizing uses its configured equity fraction. Modeled costs use maker/taker fees and fee-relative slippage; measured fills retain their actual fees.
          </p>
        </Panel>
      </div>

      <div id="tactics" className="scroll-mt-24">
        <Panel title="Protect · TP / SL / short-range">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <RangeKnob
              label={`TP ATR · SL ${((cfg.slOfTp ?? 1) * 100).toFixed(0)}% of TP`}
              value={cfg.tpAtr ?? 1}
              min={TP_ATR_MIN}
              max={TP_ATR_MAX}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => {
                const tpAtr = snapTpAtr(n);
                const slOfTp = snapSlOfTp(cfg.slOfTp ?? 1);
                setCfg({ microRange: false, minimalRange: false, shortRange: false, tpAtr, slOfTp, slAtr: slAtrOf(tpAtr, slOfTp), tpRatio: tpRatioOf(slOfTp) });
              }}
              onCommit={applyLive}
              ariaLabel="Take-profit ATR multiple"
            />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-muted">SL as ratio of TP</span>
              <div className="flex flex-wrap gap-1">
                {SL_OF_TP.map((r) => {
                  const on = snapSlOfTp(cfg.slOfTp ?? 1) === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const tpAtr = snapTpAtr(cfg.tpAtr ?? 1);
                        setCfg({ microRange: false, minimalRange: false, shortRange: false, slOfTp: r, tpAtr, slAtr: slAtrOf(tpAtr, r), tpRatio: tpRatioOf(r) });
                        applyLive();
                      }}
                      className={`${chip} min-w-11 ${on ? chipOn : chipOff}`}
                    >
                      {r.toFixed(2)}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-subtle">
                Requested SL ratio {cfg.slOfTp?.toFixed(2)}× TP · initial stop raised when needed by the overall minimum
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted">Micro · 0.2–0.3% price targets</span>
              <div className="flex flex-wrap gap-1">
                {MICRO_TP_PCT.map((tpAtr) => <button key={tpAtr} type="button"
                  aria-pressed={cfg.microRange === true && cfg.tpAtr === tpAtr}
                  className={`${chip} ${cfg.microRange && cfg.tpAtr === tpAtr ? chipOn : chipOff}`}
                  onClick={() => { const slOfTp = snapSlOfTp(cfg.slOfTp ?? .5);
                    setCfg({ microRange: true, minimalRange: false, shortRange: false, tpAtr, slOfTp,
                      slAtr: tpAtr * slOfTp, tpRatio: 1 / slOfTp, maxHoldTicks: 15 }); applyLive(); }}>
                  {tpAtr.toFixed(1)}%
                </button>)}
                {SL_OF_TP.map((slOfTp) => <button key={slOfTp} type="button"
                  aria-label={`Micro SL ratio ${slOfTp}`}
                  aria-pressed={cfg.microRange === true && cfg.slOfTp === slOfTp}
                  className={`${chip} ${cfg.microRange && cfg.slOfTp === slOfTp ? chipOn : chipOff}`}
                  onClick={() => { const tpAtr = cfg.microRange ? cfg.tpAtr ?? .2 : .2;
                    setCfg({ microRange: true, minimalRange: false, shortRange: false, tpAtr, slOfTp,
                      slAtr: tpAtr * slOfTp, tpRatio: 1 / slOfTp, maxHoldTicks: 15 }); applyLive(); }}>
                  {slOfTp.toFixed(2)}×
                </button>)}
              </div>
              <p className="text-xs text-muted">Micro keeps its own target and position identity. Initial SL uses the overall cost-plus-distance minimum. Qualification uses completed history.</p>
            </div>
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted">Short-range strategy (live TP {DEFAULT_SHORT_MIN_TP_ATR.toFixed(2)}–0.60 · SL ≥ {DEFAULT_SHORT_MIN_SL_OF_TP.toFixed(2)}×TP)</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={Boolean(cfg.shortRange)}
                  onClick={() => {
                    if (cfg.shortRange) {
                      setCfg({ shortRange: false, minimalRange: false, microRange: false, tpAtr: 1, slOfTp: 1, slAtr: slAtrOf(1, 1), tpRatio: tpRatioOf(1) });
                    } else {
                      const { tpAtr, slOfTp } = clampLiveShortProtect(cfg.tpAtr ?? SHORT_WINNER.tpAtr, cfg.slOfTp ?? SHORT_WINNER.slOfTp);
                      setCfg({
                        shortRange: true,
                        minimalRange: false, microRange: false,
                        tpAtr,
                        slOfTp,
                        slAtr: shortSlAtrOf(tpAtr, slOfTp),
                        tpRatio: shortTpRatioOf(slOfTp),
                        maxHoldBars: 2,
                        maxHoldTicks: 12,
                      });
                    }
                    applyLive();
                  }}
                  className={`${chip} ${cfg.shortRange ? chipOn : chipOff}`}
                >
                  {cfg.shortRange ? "Short on" : "Short off"}
                </button>
                {SHORT_TP_ATR.filter((t) => t + 1e-9 >= DEFAULT_SHORT_MIN_TP_ATR).map((t) => {
                  const on = Boolean(cfg.shortRange) && snapShortTpAtr(cfg.tpAtr ?? 0) === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const slOfTp = Math.max(DEFAULT_SHORT_MIN_SL_OF_TP, snapShortSlOfTp(cfg.slOfTp ?? SHORT_WINNER.slOfTp));
                        setCfg({
                          shortRange: true,
                          minimalRange: false, microRange: false,
                          tpAtr: t,
                          slOfTp,
                          slAtr: shortSlAtrOf(t, slOfTp),
                          tpRatio: shortTpRatioOf(slOfTp),
                        });
                        applyLive();
                      }}
                      className={`${chip} min-w-11 ${on ? chipOn : chipOff}`}
                    >
                      TP {t.toFixed(2)}
                    </button>
                  );
                })}
                {SHORT_SL_OF_TP.filter((r) => r + 1e-9 >= DEFAULT_SHORT_MIN_SL_OF_TP).map((r) => {
                  const on = Boolean(cfg.shortRange) && snapShortSlOfTp(cfg.slOfTp ?? 0) === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const tpAtr = clampLiveShortProtect(cfg.shortRange && cfg.tpAtr ? cfg.tpAtr : SHORT_WINNER.tpAtr, r).tpAtr;
                        setCfg({
                          shortRange: true,
                          minimalRange: false, microRange: false,
                          tpAtr,
                          slOfTp: r,
                          slAtr: shortSlAtrOf(tpAtr, r),
                          tpRatio: shortTpRatioOf(r),
                        });
                        applyLive();
                      }}
                      className={`${chip} min-w-11 ${on ? chipOn : chipOff}`}
                    >
                      SL {formatShortRatio(r)}×
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-subtle">
                Live TP/SL chips start at {DEFAULT_SHORT_MIN_TP_ATR.toFixed(2)} / {DEFAULT_SHORT_MIN_SL_OF_TP.toFixed(2)} with the shared initial-stop floor. Each combination is scored independently. overall PF {th.shortPf?.toFixed(2) ?? "0.95"} · base PF {th.shortBasePf?.toFixed(2) ?? "0.70"}
              </span>
            </div>
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted">Minimal range (under short) · TP {MINIMAL_TP_COST[0]}–{MINIMAL_TP_COST[MINIMAL_TP_COST.length - 1]}× position cost · SL 0.25–2.5× TP</span>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={Boolean(cfg.minimalRange)}
                  onClick={() => {
                    if (cfg.minimalRange) {
                      setCfg({ minimalRange: false, microRange: false, shortRange: false, tpAtr: 1, slOfTp: 1, slAtr: slAtrOf(1, 1), tpRatio: tpRatioOf(1) });
                    } else {
                      const tpAtr = MINIMAL_WINNER.tpCost;
                      const slOfTp = MINIMAL_WINNER.slOfTp;
                      setCfg({
                        minimalRange: true, microRange: false,
                        shortRange: false,
                        tpAtr,
                        slOfTp,
                        slAtr: Math.round(tpAtr * slOfTp * 1000) / 1000,
                        tpRatio: Math.round((1 / slOfTp) * 1000) / 1000,
                        trailingPct: MINIMAL_WINNER.trailPct,
                        maxHoldBars: 2,
                        maxHoldTicks: MINIMAL_WINNER.maxHoldTicks,
                      });
                      setBlockCfg({
                        enabled: true,
                        volumeRatio: MINIMAL_BLOCK.volumeRatio,
                        overallVolumeRatio: MINIMAL_BLOCK.overallVolumeRatio,
                        sharedVolumeRatio: MINIMAL_BLOCK.sharedVolumeRatio,
                        relVolumeRatio: MINIMAL_BLOCK.relVolumeRatio,
                        volumeMode: MINIMAL_BLOCK.volumeMode,
                        overallMode: MINIMAL_BLOCK.overallMode,
                        overall: MINIMAL_BLOCK.overall,
                        stack: MINIMAL_BLOCK.stack,
                        windows: MINIMAL_BLOCK.windows,
                        sides: MINIMAL_BLOCK.sides,
                        counts: [...MINIMAL_BLOCK.counts],
                      });
                      setStrategyToggles({ axis: true, block: true, trailing: true, dca: false });
                    }
                    applyLive();
                  }}
                  className={`${chip} ${cfg.minimalRange ? chipOn : chipOff}`}
                >
                  {cfg.minimalRange ? "Minimal on" : "Minimal off"}
                </button>
                {MINIMAL_TP_COST.map((t) => {
                  const on = Boolean(cfg.minimalRange) && snapMinimalTpCost(cfg.tpAtr ?? 0) === t;
                  return (
                    <button
                      key={`mtp-${t}`}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const slOfTp = snapMinimalSlOfTp(cfg.slOfTp ?? MINIMAL_WINNER.slOfTp);
                        setCfg({
                          minimalRange: true, microRange: false,
                          shortRange: false,
                          tpAtr: t,
                          slOfTp,
                          slAtr: Math.round(t * slOfTp * 1000) / 1000,
                          tpRatio: Math.round((1 / slOfTp) * 1000) / 1000,
                          maxHoldTicks: MINIMAL_WINNER.maxHoldTicks,
                        });
                        applyLive();
                      }}
                      className={`${chip} min-w-11 ${on ? chipOn : chipOff}`}
                    >
                      {t.toFixed(2)}×
                    </button>
                  );
                })}
                {MINIMAL_SL_OF_TP.map((r) => {
                  const on = Boolean(cfg.minimalRange) && snapMinimalSlOfTp(cfg.slOfTp ?? 0) === r;
                  return (
                    <button
                      key={`msl-${r}`}
                      type="button"
                      aria-pressed={on}
                      onClick={() => {
                        const tpAtr = snapMinimalTpCost(cfg.minimalRange && cfg.tpAtr ? cfg.tpAtr : MINIMAL_WINNER.tpCost);
                        setCfg({
                          minimalRange: true, microRange: false,
                          shortRange: false,
                          tpAtr,
                          slOfTp: r,
                          slAtr: Math.round(tpAtr * r * 1000) / 1000,
                          tpRatio: Math.round((1 / r) * 1000) / 1000,
                          maxHoldTicks: MINIMAL_WINNER.maxHoldTicks,
                        });
                        applyLive();
                      }}
                      className={`${chip} min-w-11 ${on ? chipOn : chipOff}`}
                    >
                      SL {r.toFixed(2)}×
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-subtle">
                Default {MINIMAL_WINNER.tpCost.toFixed(2)}× cost / SL {MINIMAL_WINNER.slOfTp.toFixed(2)}× · hold {MINIMAL_WINNER.maxHoldTicks} · trail 3.00×/1.75 and 3.00×/1.25. Axis + Block. Initial SL respects costs plus the shared net distance.
              </span>
            </div>
            <RangeKnob
              label="Short overall PF"
              value={th.shortPf ?? 0.95}
              min={0.6}
              max={2.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ shortPf: n })}
              onCommit={applyLive}
              ariaLabel="Short-range overall PF"
            />
            <RangeKnob
              label="Short base PF"
              value={th.shortBasePf ?? 0.7}
              min={0.5}
              max={1.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setTh({ shortBasePf: n })}
              onCommit={applyLive}
              ariaLabel="Short-range base PF"
            />
            <RangeKnob
              label="DCA total legs"
              value={cfg.dcaCount}
              min={1}
              max={3}
              step={1}
              format={(n) => n === 1 ? "no adds" : `${n - 1} adds`}
              onChange={(n) => setCfg({ dcaCount: n })}
              ariaLabel="DCA total legs"
            />
            <RangeKnob
              label="DCA trigger coefficient"
              value={cfg.dcaDrawdown}
              min={0.3}
              max={1.6}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => setCfg({ dcaDrawdown: n })}
              ariaLabel="DCA trigger coefficient"
            />
            <RangeKnob
              label="Axis levels"
              value={cfg.axisLevels}
              min={2}
              max={8}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setCfg({ axisLevels: n })}
              onCommit={applyLive}
              ariaLabel="Axis levels"
            />
            <RangeKnob
              label="Axis spacing"
              value={cfg.axisSpacing}
              min={0.3}
              max={2}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => setCfg({ axisSpacing: n })}
              onCommit={applyLive}
              ariaLabel="Axis spacing"
            />
            <RangeKnob
              label={`Stop ATR · R ${cfg.tpRatio.toFixed(3)}`}
              value={cfg.slAtr}
              min={0.8}
              max={2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setCfg({ slAtr: n })}
              onCommit={applyLive}
              ariaLabel="Stop ATR multiple"
            />
            <RangeKnob
              label="Max hold (bars)"
              value={cfg.maxHoldBars ?? 3}
              min={1}
              max={8}
              step={1}
              format={(n) => `${n} bar`}
              onChange={(n) => setCfg({ maxHoldBars: n })}
              onCommit={applyLive}
              ariaLabel="Max hold bars"
            />
            <RangeKnob
              label="Max hold (ticks)"
              value={cfg.maxHoldTicks ?? 16}
              min={4}
              max={40}
              step={1}
              format={(n) => `${n} min`}
              onChange={(n) => setCfg({ maxHoldTicks: n })}
              onCommit={applyLive}
              ariaLabel="Max hold ticks"
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            Take-profit ATR 0.8–1.6. SL is 1.00× or 1.25× TP (no sub-1 SL). Trail 1.4–1.5% follows the
            peak, not the last tick. Short-range holds default 3 bars / 16 ticks.
          </p>
        </Panel>
      </div>

      <div id="short-progress" className="scroll-mt-24">
        <Panel title="Short Ranges Progress">
          <p className="mb-3 text-sm text-muted">
            Own short-range process: indications, last-part / activity / drawdown / previous-relation
            windows, and PF gates. Base PF may sit under 1 so Axis and Block overlays can still fire
            on the performing remainder.
          </p>
          <div className="mb-3 flex flex-wrap gap-1">
            <button
              type="button"
              aria-pressed={shortProgress.enabled}
              className={`${chip} ${shortProgress.enabled ? chipOn : chipOff}`}
              onClick={() => setShortProgress({ enabled: !shortProgress.enabled })}
            >
              {shortProgress.enabled ? "Short progress on" : "Short progress off"}
            </button>
            <button
              type="button"
              aria-pressed={shortProgress.bestOnly}
              className={`${chip} ${shortProgress.bestOnly ? chipOn : chipOff}`}
              onClick={() => setShortProgress({ bestOnly: !shortProgress.bestOnly })}
            >
              {shortProgress.bestOnly ? "Best only" : "All indications"}
            </button>
            <button
              type="button"
              aria-pressed={shortProgress.evalPositiveOnly !== false}
              className={`${chip} ${shortProgress.evalPositiveOnly !== false ? chipOn : chipOff}`}
              onClick={() => setShortProgress({ evalPositiveOnly: shortProgress.evalPositiveOnly === false })}
            >
              {shortProgress.evalPositiveOnly !== false ? "Eval positive only" : "Allow PF under 1"}
            </button>
          </div>
          <div className="mb-3 flex flex-wrap gap-1">
            {SHORT_PROGRESS_INDICATIONS.map((id) => {
              const on = shortProgress.indications.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  className={`${chip} ${on ? chipOn : chipOff}`}
                  onClick={() => {
                    const next = on
                      ? shortProgress.indications.filter((x) => x !== id)
                      : [...shortProgress.indications, id];
                    setShortProgress({ indications: next.length ? next : [...DEFAULT_SHORT_PROGRESS.indications] });
                  }}
                >
                  {id}
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <RangeKnob
              label="Short overall PF"
              value={shortProgress.overallPf}
              min={0.4}
              max={2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ overallPf: n })}
              ariaLabel="Short progress overall PF"
            />
            <RangeKnob
              label="Short base PF"
              value={shortProgress.basePf}
              min={0.4}
              max={1.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ basePf: n })}
              ariaLabel="Short progress base PF"
            />
            <RangeKnob
              label="Short Axis PF"
              value={shortProgress.axisPf}
              min={0.5}
              max={2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ axisPf: n })}
              ariaLabel="Short progress Axis PF"
            />
            <RangeKnob
              label="Short Block PF"
              value={shortProgress.blockPf}
              min={0.7}
              max={2.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ blockPf: n })}
              ariaLabel="Short progress Block PF"
            />
            <RangeKnob
              label="Min TP ATR"
              value={shortProgress.minTpAtr}
              min={0.48}
              max={0.6}
              step={0.02}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ minTpAtr: n })}
              ariaLabel="Short progress min TP ATR"
            />
            <RangeKnob
              label="Max TP ATR"
              value={shortProgress.maxTpAtr ?? 0.6}
              min={0.48}
              max={0.6}
              step={0.02}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ maxTpAtr: n })}
              ariaLabel="Short progress max TP ATR"
            />
            <RangeKnob
              label="Min SL of TP"
              value={shortProgress.minSlOfTp}
              min={0.75}
              max={2.5}
              step={0.25}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setShortProgress({ minSlOfTp: n })}
              ariaLabel="Short progress min SL of TP"
            />
            <RangeKnob
              label="Auto eval hours"
              value={shortProgress.evalHours ?? DEFAULT_PREHISTORY_HOURS}
              min={4}
              max={MAX_PREHISTORY_HOURS}
              step={4}
              format={(n) => `${n}h`}
              onChange={(n) => setShortProgress({ evalHours: n })}
              ariaLabel="Short progress auto eval lookback hours"
            />
            <RangeKnob
              label="Drawdown lookback"
              value={shortProgress.drawdownLookback}
              min={4}
              max={40}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setShortProgress({ drawdownLookback: n })}
              ariaLabel="Short progress drawdown lookback"
            />
            <RangeKnob
              label="Previous relation N"
              value={shortProgress.prevRelN}
              min={3}
              max={24}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setShortProgress({ prevRelN: n })}
              ariaLabel="Short progress previous relation N"
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            Last parts {shortProgress.lastParts.join("/")} · activity {shortProgress.activityWindows.join("/")}h ·
            TP {shortProgress.minTpAtr.toFixed(2)}–{(shortProgress.maxTpAtr ?? 0.6).toFixed(2)} / min SL {shortProgress.minSlOfTp.toFixed(2)} (all supported cells are evaluated independently) ·
            auto-eval {shortProgress.evalHours ?? 20}h · {shortProgress.evalPositiveOnly !== false ? "positive PF only" : "allow PF under 1"} ·
            base under 1 is allowed for overlay; Block default {shortProgress.blockPf.toFixed(2)}.
          </p>
        </Panel>
      </div>

      <div id="interval" className="scroll-mt-24">
        <Panel title="20-min interval strategy">
          <p className="mb-3 text-sm text-muted">
            Rolling interval for Block volume scale and relation coordinations. Red windows cut size (never halt entries);
            stable green windows lean in. Default 20 minutes. Syncs system-wide with live evals and stats.
          </p>
          <div className="mb-3 flex flex-wrap gap-1">
            <button
              type="button"
              aria-pressed={intervalStrategy.enabled}
              className={`${chip} ${intervalStrategy.enabled ? chipOn : chipOff}`}
              onClick={() => setIntervalStrategy({ enabled: !intervalStrategy.enabled })}
            >
              {intervalStrategy.enabled ? "Interval on" : "Interval off"}
            </button>
            <button
              type="button"
              aria-pressed={intervalStrategy.scaleVol}
              className={`${chip} ${intervalStrategy.scaleVol ? chipOn : chipOff}`}
              onClick={() => setIntervalStrategy({ scaleVol: !intervalStrategy.scaleVol })}
            >
              {intervalStrategy.scaleVol ? "Scale Block vol" : "No vol scale"}
            </button>
            <button
              type="button"
              aria-pressed={intervalStrategy.scoreRelations}
              className={`${chip} ${intervalStrategy.scoreRelations ? chipOn : chipOff}`}
              onClick={() => setIntervalStrategy({ scoreRelations: !intervalStrategy.scoreRelations })}
            >
              {intervalStrategy.scoreRelations ? "Rescore relations" : "No relation score"}
            </button>
            <button
              type="button"
              aria-pressed={intervalStrategy.evalOnCadence}
              className={`${chip} ${intervalStrategy.evalOnCadence ? chipOn : chipOff}`}
              onClick={() => setIntervalStrategy({ evalOnCadence: !intervalStrategy.evalOnCadence })}
            >
              {intervalStrategy.evalOnCadence ? "Eval on cadence" : "Eval by hours"}
            </button>
            <button
              type="button"
              className={`${chip} ${chipOff}`}
              onClick={() => setIntervalStrategy({ ...DEFAULT_INTERVAL_STRATEGY })}
            >
              Reset 20m defaults
            </button>
          </div>
          <div className="mb-3">
            <p className="mb-1 text-xs font-medium uppercase tracking-widest text-subtle">Minutes</p>
            <div className="flex flex-wrap gap-1">
              {INTERVAL_MINUTES_OPTIONS.map((m) => {
                const on = intervalStrategy.minutes === m;
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    className={`${chip} ${on ? chipOn : chipOff}`}
                    onClick={() => setIntervalStrategy({ minutes: m })}
                  >
                    {m}m
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <RangeKnob
              label="Min vol scale"
              value={intervalStrategy.minScale}
              min={0.2}
              max={1}
              step={0.05}
              format={(n) => `×${n.toFixed(2)}`}
              onChange={(n) => setIntervalStrategy({ minScale: n })}
              ariaLabel="Interval min volume scale"
            />
            <RangeKnob
              label="Max vol scale"
              value={intervalStrategy.maxScale}
              min={0.8}
              max={1.5}
              step={0.05}
              format={(n) => `×${n.toFixed(2)}`}
              onChange={(n) => setIntervalStrategy({ maxScale: n })}
              ariaLabel="Interval max volume scale"
            />
            <RangeKnob
              label="Lean-in PF"
              value={intervalStrategy.leanPf}
              min={1.1}
              max={2.5}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setIntervalStrategy({ leanPf: n })}
              ariaLabel="Interval lean-in profit factor"
            />
            <RangeKnob
              label="Cut PF"
              value={intervalStrategy.cutPf}
              min={0.5}
              max={1.2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setIntervalStrategy({ cutPf: n })}
              ariaLabel="Interval cut profit factor"
            />
            <RangeKnob
              label="History windows"
              value={intervalStrategy.histWindows}
              min={2}
              max={8}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setIntervalStrategy({ histWindows: n })}
              ariaLabel="Interval history windows"
            />
            <RangeKnob
              label="Stable green"
              value={intervalStrategy.stableGreen}
              min={2}
              max={6}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setIntervalStrategy({ stableGreen: n })}
              ariaLabel="Interval stable green windows"
            />
            <RangeKnob
              label="Red cut windows"
              value={intervalStrategy.redCut}
              min={1}
              max={6}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setIntervalStrategy({ redCut: n })}
              ariaLabel="Interval red cut windows"
            />
            <RangeKnob
              label="Relation haircut"
              value={intervalStrategy.relationHaircut}
              min={0.2}
              max={1}
              step={0.05}
              format={(n) => `×${n.toFixed(2)}`}
              onChange={(n) => setIntervalStrategy({ relationHaircut: n })}
              ariaLabel="Interval relation haircut"
            />
            <RangeKnob
              label="Relation keep PF"
              value={intervalStrategy.relationKeepPf}
              min={0.5}
              max={1.2}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setIntervalStrategy({ relationKeepPf: n })}
              ariaLabel="Interval relation keep PF"
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            {intervalStrategy.enabled ? "On" : "Off"} · {intervalStrategy.minutes}m · scale {intervalStrategy.minScale.toFixed(2)}–{intervalStrategy.maxScale.toFixed(2)} ·
            lean PF {intervalStrategy.leanPf.toFixed(2)} / cut {intervalStrategy.cutPf.toFixed(2)} ·
            {intervalStrategy.scaleVol ? "vol scale" : "no vol"} · {intervalStrategy.scoreRelations ? "relations" : "no relations"} ·
            eval {intervalStrategy.evalOnCadence ? `every ${intervalStrategy.minutes}m` : "by Block hours"}.
          </p>
        </Panel>
      </div>

      <div id="block" className="scroll-mt-24">
        <Panel title="Block strategy · overall + Active">
          <p className="text-sm text-muted">
            <strong>Overall</strong> adds volume on the whole book, plus independent extra layers per <strong>symbol</strong> and per <strong>direction</strong>. Shared stacks those lanes additively (not split). Defaults: shared/overall vol 2.5 · additive 0.1 · pause 1 · N=1 gated at PF 1.15.
            <strong> Active</strong> only executes Block-adjusted legs (not unadjusted general size).
            Normal/general stays calc-only when Strategy → Normal is off.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={strategyToggles.block && blockCfg.enabled ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => {
                const on = !(strategyToggles.block && blockCfg.enabled);
                setStrategyToggles({ block: on });
                setBlockCfg({ enabled: on });
              }}
            >
              {strategyToggles.block && blockCfg.enabled ? "Block on" : "Block off"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.stack !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ stack: !(blockCfg.stack !== false) })}
            >
              {blockCfg.stack !== false ? "Stack 1–2" : "Stack off"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.windows !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ windows: !(blockCfg.windows !== false) })}
            >
              {blockCfg.windows !== false ? "Windows 1–6" : "Windows off"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.endStageOnly ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ endStageOnly: !blockCfg.endStageOnly })}
            >
              {blockCfg.endStageOnly ? "End stage only" : "Live cadence"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.flattenConflict ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ flattenConflict: !blockCfg.flattenConflict })}
            >
              Flatten conflict
            </Button>
            <Button
              size="sm"
              variant={blockCfg.addOnWin ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ addOnWin: !blockCfg.addOnWin })}
            >
              Add on win
            </Button>
            <Button
              size="sm"
              variant={blockCfg.overall !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ overall: !(blockCfg.overall !== false) })}
            >
              {blockCfg.overall !== false ? "Overall book" : "Per lane"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.overall !== false && blockCfg.overallSymbol !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ overallSymbol: !(blockCfg.overallSymbol !== false) })}
            >
              {blockCfg.overallSymbol !== false ? "Overall symbol" : "No symbol Overall"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.overall !== false && blockCfg.overallDirection !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ overallDirection: !(blockCfg.overallDirection !== false) })}
            >
              {blockCfg.overallDirection !== false ? "Overall direction" : "No dir Overall"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.overallSharedStack !== "split" ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() =>
                setBlockCfg({ overallSharedStack: blockCfg.overallSharedStack === "split" ? "additive" : "split" })
              }
            >
              {blockCfg.overallSharedStack === "split" ? "Shared stack split" : "Shared stack additive"}
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="h-11 sm:h-8"
              onClick={() => {
                const order = ["both", "one", "mixed", "long", "short"] as const;
                const i = order.indexOf((blockCfg.sides as (typeof order)[number]) || "both");
                setBlockCfg({ sides: order[(i + 1) % order.length] });
              }}
            >
              {blockCfg.sides === "one"
                ? "One side forced"
                : blockCfg.sides === "long"
                  ? "Long only"
                  : blockCfg.sides === "short"
                    ? "Short only"
                    : blockCfg.sides === "mixed"
                      ? "Mixed hedge"
                      : "Both directions"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.activeLive !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ activeLive: !(blockCfg.activeLive !== false), minActiveLevel: blockCfg.minActiveLevel || 1 })}
            >
              {blockCfg.activeLive !== false ? `Active ON · ${blockCfg.minActiveLevel || 1} step` : "Active off"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.autoEval !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ autoEval: !(blockCfg.autoEval !== false) })}
            >
              {blockCfg.autoEval !== false ? "Auto eval 2h" : "Auto eval off"}
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="h-11 sm:h-8"
              onClick={() => {
                const order = ["shared", "additive", "parallel"] as const;
                const i = order.indexOf((blockCfg.volumeMode as (typeof order)[number]) || "parallel");
                setBlockCfg({ volumeMode: order[(i + 1) % order.length] });
              }}
            >
              {blockCfg.volumeMode === "additive"
                ? "Vol · additive"
                : blockCfg.volumeMode === "shared"
                  ? "Vol · shared"
                  : "Vol · shared+additive"}
            </Button>
            <Button
              size="sm"
              variant="primary"
              className="h-11 sm:h-8"
              onClick={() => {
                const order = ["shared", "additive", "parallel"] as const;
                const i = order.indexOf((blockCfg.overallMode as (typeof order)[number]) || "shared");
                setBlockCfg({ overallMode: order[(i + 1) % order.length] });
              }}
            >
              {blockCfg.overallMode === "additive"
                ? "Overall · additive"
                : blockCfg.overallMode === "parallel"
                  ? "Overall · both"
                  : "Overall · shared"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.relAdditive !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ relAdditive: !(blockCfg.relAdditive !== false) })}
            >
              {blockCfg.relAdditive !== false ? "Rel vol additive" : "Rel vol off"}
            </Button>
            <Button
              size="sm"
              variant={blockCfg.liveDisable !== false ? "primary" : "secondary"}
              className="h-11 sm:h-8"
              onClick={() => setBlockCfg({ liveDisable: !(blockCfg.liveDisable !== false) })}
            >
              {blockCfg.liveDisable !== false ? "Disable last-N" : "Disable last-N off"}
            </Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <RangeKnob
              label="Active step (min level)"
              value={blockCfg.minActiveLevel || 1}
              min={1}
              max={6}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ minActiveLevel: n, activeLive: true })}
              ariaLabel="Block Active minimum step"
            />
            <RangeKnob
              label="Max block multiple"
              value={blockCfg.maxMultiple}
              min={1}
              max={16}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ maxMultiple: n })}
              ariaLabel="Max block multiple"
            />
            <RangeKnob
              label="Min block multiple"
              value={blockCfg.minMultiple}
              min={1}
              max={12}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ minMultiple: n })}
              ariaLabel="Min block multiple"
            />
            <RangeKnob
              label="Volume ratio"
              value={blockCfg.volumeRatio ?? DEFAULT_BLOCK_VOLUME_RATIO}
              min={BLOCK_VOLUME_RATIO_MIN}
              max={BLOCK_VOLUME_RATIO_MAX}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ volumeRatio: n })}
              ariaLabel="Block volume ratio"
            />
            <RangeKnob
              label="Set Block evaluation Last-N"
              value={blockCfg.setBlockLastN ?? 8}
              min={3}
              max={75}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ setBlockLastN: n })}
              ariaLabel="Set Block evaluation Last-N"
            />
            <RangeKnob
              label="Set Block pause Last-N"
              value={blockCfg.setBlockPauseLastN ?? 12}
              min={3}
              max={75}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ setBlockPauseLastN: n })}
              ariaLabel="Set Block pause Last-N"
            />
            <RangeKnob
              label="Shared Block vol"
              value={blockCfg.sharedVolumeRatio ?? DEFAULT_SHARED_BLOCK_VOLUME_RATIO}
              min={BLOCK_SHARED_VOLUME_MIN}
              max={BLOCK_SHARED_VOLUME_MAX}
              step={0.1}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ sharedVolumeRatio: n })}
              ariaLabel="Shared Block volume ratio"
            />
            <RangeKnob
              label="Overall Block vol"
              value={blockCfg.overallVolumeRatio ?? DEFAULT_OVERALL_BLOCK_VOLUME_RATIO}
              min={BLOCK_SHARED_VOLUME_MIN}
              max={BLOCK_SHARED_VOLUME_MAX}
              step={0.1}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ overallVolumeRatio: n })}
              ariaLabel="Overall Block volume ratio"
            />
            <RangeKnob
              label="Relation vol ratio"
              value={blockCfg.relVolumeRatio ?? DEFAULT_BLOCK_VOLUME_RATIO}
              min={BLOCK_VOLUME_RATIO_MIN}
              max={BLOCK_VOLUME_RATIO_MAX}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ relVolumeRatio: n })}
              ariaLabel="Relation additive volume ratio"
            />
            <RangeKnob
              label="Max volume multiple"
              value={blockCfg.maxVolumeMultiplier ?? DEFAULT_MAX_VOLUME_MULTIPLIER}
              min={BLOCK_MAX_VOLUME_MUL_MIN}
              max={BLOCK_MAX_VOLUME_MUL_MAX}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => setBlockCfg({ maxVolumeMultiplier: n })}
              ariaLabel="Block max volume multiplier"
            />
            <RangeKnob
              label="Pause count ratio"
              value={blockCfg.pauseCountRatio ?? 1}
              min={0}
              max={4}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ pauseCountRatio: n })}
              ariaLabel="Block pause count ratio"
            />
            <RangeKnob
              label="Valid execute N"
              value={blockCfg.validExecN ?? blockCfg.liveExecN ?? 15}
              min={8}
              max={40}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ validExecN: n, liveExecN: n })}
              ariaLabel="Valid execute last N"
            />
            <RangeKnob
              label="Disable last N"
              value={blockCfg.liveLastN ?? 12}
              min={4}
              max={40}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ liveLastN: n })}
              ariaLabel="Disable last N"
            />
            <RangeKnob
              label="Block min PF"
              value={th.blockPf ?? blockCfg.liveDisableMinPf ?? 1.6}
              min={1.1}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => {
                setTh({ blockPf: n });
                setBlockCfg({ liveDisableMinPf: n, minRelPf: n });
              }}
              ariaLabel="Block min PF"
            />
            <RangeKnob
              label="Eval hours"
              value={blockCfg.evalHours ?? 2}
              min={1}
              max={12}
              step={1}
              format={(n) => `${n}h`}
              onChange={(n) => setBlockCfg({ evalHours: n })}
              ariaLabel="Block relation eval hours"
            />
            <RangeKnob
              label="Symbol eval hours"
              value={blockCfg.symbolEvalHours ?? 100}
              min={24}
              max={168}
              step={4}
              format={(n) => `${n}h`}
              onChange={(n) => setBlockCfg({ symbolEvalHours: n })}
              ariaLabel="Per-symbol validation hours"
            />
            <RangeKnob
              label="Min relation PF"
              value={blockCfg.minRelPf ?? 1.2}
              min={1}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ minRelPf: n })}
              ariaLabel="Min relation PF"
            />
            <RangeKnob
              label="PF ratio"
              value={blockCfg.pfRatio ?? 1.3}
              min={1.25}
              max={3}
              step={0.05}
              format={(n) => n.toFixed(2)}
              onChange={(n) => setBlockCfg({ pfRatio: n })}
              ariaLabel="Block PF ratio"
            />
            <RangeKnob
              label="Eval last N"
              value={blockCfg.evalPosCount ?? 6}
              min={1}
              max={6}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setBlockCfg({ evalPosCount: n })}
              ariaLabel="Block eval last N"
            />
            <RangeKnob
              label="Cadence"
              value={blockCfg.cadence}
              min={4}
              max={40}
              step={1}
              format={(n) => `${n} ticks`}
              onChange={(n) => setBlockCfg({ cadence: n })}
              ariaLabel="Block cadence"
            />
          </div>
          {stageEval?.blockAdjust ? (
            <p className="mt-3 text-xs text-muted">
              Last end-stage: {stageEval.blockAdjust.blocks} blocks · cancelled {stageEval.blockAdjust.cancelled} ·
              added {stageEval.blockAdjust.added} · flattened {stageEval.blockAdjust.flattened}
            </p>
          ) : null}
        </Panel>
      </div>

      <div id="dca" className="scroll-mt-24">
        <Panel title="DCA">
          <p className="mb-3 text-sm text-muted">
            Independent of Trailing/Axis/Block. Live execution stays off unless enabled here. Internal
            compute still includes DCA cells when you run complete.
          </p>
          <div className="mb-3 flex flex-wrap gap-1">
            <button
              type="button"
              className={`${chip} ${strategyToggles.dca ? chipOn : chipOff}`}
              onClick={() => setStrategyToggles({ dca: !strategyToggles.dca })}
            >
              DCA {strategyToggles.dca ? "on" : "off"}
            </button>
          </div>
          <div className={`grid gap-4 sm:grid-cols-2 ${strategyToggles.dca ? "" : "opacity-50"}`}>
            <RangeKnob
              label="DCA drawdown step"
              value={cfg.dcaDrawdown}
              min={0.3}
              max={2}
              step={0.1}
              format={(n) => n.toFixed(1)}
              onChange={(n) => setCfg({ dcaDrawdown: n })}
              onCommit={applyLive}
              ariaLabel="DCA drawdown"
            />
          </div>
        </Panel>
      </div>

      <div id="indicators" className="scroll-mt-24">
        <Panel
          title={`Indicator stack · ${active.name}`}
          action={
            dirty ? (
              <button
                type="button"
                className="text-xs font-medium text-primary hover:underline"
                onClick={() => resetParams(active.id)}
              >
                Reset stack
              </button>
            ) : (
              <Pill>{active.kind === "normal" ? "Normal · no type adj" : active.kind}</Pill>
            )
          }
        >
          <p className="mb-3 text-sm text-muted">{active.thesis}</p>
          <ul className="divide-y divide-border">
            {active.indicators.map((ind) => (
              <li key={ind.label} className="py-3">
                <div className="text-sm font-medium">{ind.label}</div>
                <div className="text-xs uppercase tracking-wide text-subtle">{ind.id}</div>
                {Object.keys(ind.params).length === 0 ? (
                  <p className="mt-2 text-xs text-muted">Session default — no knobs</p>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {Object.entries(ind.params).map(([k, def]) => {
                      const key = paramKey(active.id, ind.label, k);
                      const bounds = paramBounds(k, def);
                      const value = params[key] ?? def;
                      return (
                        <RangeKnob
                          key={key}
                          label={k}
                          value={value}
                          min={bounds.min}
                          max={bounds.max}
                          step={bounds.step}
                          format={(n) => n.toFixed(bounds.step < 1 ? 1 : 0)}
                          onChange={(n) => setParam(key, n)}
                          ariaLabel={`${ind.label} ${k}`}
                        />
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div id="universe" className="scroll-mt-24">
        <Panel title="Universe">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <RangeKnob
              label="Symbol count"
              value={symbolCount}
              min={8}
              max={VST_MAX_SYMBOLS}
              step={1}
              format={(n) => String(n)}
              onChange={(n) => setSymbolCount(n)}
              ariaLabel="Symbol count"
            />
            <Field label="Order type">
              <select
                aria-label="Order type"
                className="h-11 border border-border bg-surface px-2 text-sm sm:h-8"
                value={orderType}
                onChange={(e) => {
                  setOrderType(e.target.value as OrderTypeId);
                  applyLive();
                }}
              >
                {(venueTypes.length ? venueTypes : ORDER_TYPES).map((ot) => (
                  <option key={ot.id} value={ot.id}>
                    {ot.label}
                  </option>
                ))}
              </select>
            </Field>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-muted">BingX tape</span>
              <Segmented
                value={liveTape ? "on" : "off"}
                onChange={(v) => setLiveTape(v === "on")}
                options={[
                  { id: "on", label: "Live tape" },
                  { id: "off", label: "Synthetic" },
                ]}
              />
            </div>
          </div>
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-subtle">Strategy types · Normal first</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {STRATEGY_KINDS.map((k) => {
                const on = enabledKinds.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={on}
                    title={k.blurb}
                    onClick={() => toggleKind(k.id)}
                    className={on ? `${chip} ${chipOn}` : `${chip} ${chipOff}`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-muted">
              Normal is general configs and lanes with no type adjustment. {STRATEGIES.length} playbooks total ·{" "}
              {playbooks.length} enabled.
            </p>
          </div>
        </Panel>
      </div>

      <div id="volume" className="scroll-mt-24">
        <Panel title="Volume coordination">
          <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 xl:grid-cols-4">
            <StatLine k="Window" v={`last ${lastNs.picks} picks`} />
            <StatLine k="Vol-weighted confirm" v={live.vol.vf.toFixed(2)} />
            <StatLine k="Engine size ×" v={fmtNum(engineSize, 2)} />
            <StatLine k="Axis vs normal" v={`${(cfg.axisPartialRatio ?? 3).toFixed(1)}×`} />
            <StatLine k="Block extra" v={fmtNum(blockExtra, 2)} />
            <StatLine k="Confirm" v={live.vol.confirm} />
            <StatLine k="High-vol WR" v={fmtWr(live.vol.highVolWr)} />
            <StatLine k="Low-vol WR" v={fmtWr(live.vol.lowVolWr)} />
            <StatLine k="High-vol net" v={fmtUsd(live.vol.highVolNet)} />
            <StatLine k="Low-vol net" v={fmtUsd(live.vol.lowVolNet)} />
            <StatLine k="Gate min VF" v={th.minVf.toFixed(2)} />
          </div>
          <p className="mt-3 text-sm text-muted">{live.vol.reason}</p>
        </Panel>
      </div>

      <div id="combos" className="scroll-mt-24">
        <Panel title="Combination filter">
          <div className="flex flex-wrap gap-3">
            <Segmented
              value={comboOnly ? "pos" : "all"}
              onChange={(v) => setComboOnly(v === "pos")}
              options={[
                { id: "pos", label: "Positive only" },
                { id: "all", label: "All tracks" },
              ]}
            />
            <Segmented
              value={comboTactic}
              onChange={(v) => setComboTactic(v as TacticKind | "all")}
              options={[{ id: "all", label: "All tactics" }, ...TACTICS.filter((t) => t !== "dca").map((t) => ({ id: t, label: TACTIC_META[t].label }))]}
            />
            <Segmented
              value={comboRange}
              onChange={(v) => setComboRange(v as RangeType | "all")}
              options={[{ id: "all", label: "All ranges" }, ...RANGE_TYPES.map((r) => ({ id: r, label: RANGE_META[r].label }))]}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-4">
            <StatLine k="Tracks" v={live.book.totalCombos.toLocaleString()} />
            <StatLine k="Positive" v={live.book.positiveCombos.toLocaleString()} />
            <StatLine k="Validated lanes" v={String(live.book.validated)} />
            <StatLine k="Combo last N" v={`N${lastNs.combos}`} />
          </div>
        </Panel>
      </div>

      <div id="replay" className="scroll-mt-24">
        <Panel title="Replay">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1 sm:col-span-2 xl:col-span-3">
              <span className="text-xs font-medium text-muted">Time range</span>
              <Segmented
                value={replayRangeId}
                onChange={(v) => setReplayRangeId(v as typeof replayRangeId)}
                options={REPLAY_RANGES.map((r) => ({ id: r.id, label: r.label }))}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-muted">Speed</span>
              <Segmented
                value={String(replaySpeed)}
                onChange={(v) => setReplaySpeed(Number(v) as 1 | 2 | 4)}
                options={[
                  { id: "1", label: "1×" },
                  { id: "2", label: "2×" },
                  { id: "4", label: "4×" },
                ]}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <span className="text-xs font-medium text-muted">Transport</span>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" className="h-11 sm:h-8" variant={replayPlaying ? "secondary" : "primary"} onClick={() => setReplayPlaying(!replayPlaying)}>
                  {replayPlaying ? "Pause replay" : "Play replay"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-11 sm:h-8"
                  onClick={() => {
                    setReplayPlaying(false);
                    setReplayIndex(WARMUP);
                  }}
                >
                  Rewind
                </Button>
              </div>
            </div>
            <RangeKnob
              label="Bar"
              value={replayIndex}
              min={WARMUP}
              max={replayMax}
              step={1}
              format={(n) => `${n} / ${replayMax}`}
              onChange={(n) => {
                setReplayPlaying(false);
                setReplayIndex(n);
              }}
              ariaLabel="Replay bar"
            />
          </div>
          <p className="mt-3 text-xs text-muted">
            {REPLAY_RANGES.find((r) => r.id === replayRangeId)?.hours ?? 48}h · 15m bars · warmup {WARMUP} · opens on{" "}
            <Link to="/replay" className="font-medium text-primary hover:underline">
              Replay
            </Link>
            .
          </p>
        </Panel>
      </div>

      <div id="execution" className="scroll-mt-24">
        <Panel title="Execution and caps">
          <div className="grid grid-cols-2 gap-x-6 sm:grid-cols-3 xl:grid-cols-4">
            <StatLine k="Max symbols" v={String(VST_MAX_SYMBOLS)} />
            <StatLine k="Max position legs" v={String(VST_MAX_POSITIONS)} />
            <StatLine k="Position slots" v={`${symbolCount * 2} (L+S)`} />
            <StatLine k="Orders" v="Unlimited" />
            <StatLine k="Batch size" v={String(VST_BATCH_SIZE)} />
            <StatLine k="Rate" v={`${VST_RATE_PER_SEC}/s burst ${VST_RATE_BURST}`} />
            <StatLine k="Rate window" v={String(VST_RATE_WINDOW)} />
            <StatLine k="Tick" v={`${VST_TICK_MS} ms · ${TICKS_PER_HOUR}/h`} />
            <StatLine k="TP / SL" v={`${cfg.tpRatio.toFixed(2)}R · 0.60–3.00`} />
            <StatLine k="Live notional cap" v={fmtUsd(MAX_LIVE_NOTIONAL, 0)} />
            <StatLine k="Min size ratio" v={`${minSizeRatio.toFixed(2)}×`} />
            <StatLine k="Margin" v={marginMode} />
            <StatLine k="Position mode" v={hedgeMode ? "hedge L+S" : "one-way"} />
            <StatLine k="Leverage" v="max / contract" />
            <StatLine k="Research unit base" v={fmtUsd(BASE_EQUITY, 0)} />
            <StatLine k="Unit notional" v={fmtUsd(UNIT_NOTIONAL, 0)} />
            <StatLine k="Cost steps" v={`${COST_STEPS.length} (${COST_STEPS[0]}–${COST_STEPS[COST_STEPS.length - 1]})`} />
            <StatLine k="Range types" v={String(RANGE_TYPES.length)} />
            <StatLine k="Tactics" v={String(TACTICS.length)} />
            <StatLine k="Last N options" v={LAST_N_OPTIONS.map((n) => `N${n}`).join(" ")} />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill tone="accent">{VST_MAX_SYMBOLS} symbols max</Pill>
            <Pill>{VST_MAX_POSITIONS} position legs</Pill>
            <Pill>Unlimited orders</Pill>
            <Pill>TP/SL 0.25–3.00 step 0.25</Pill>
            <Pill>Slots = symbol + direction</Pill>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Field label="Margin">
              <Segmented
                value={marginMode}
                onChange={(v) => setLiveExec({ marginMode: v as "cross" | "isolated" })}
                options={[
                  { id: "cross", label: "Cross" },
                  { id: "isolated", label: "Isolated" },
                ]}
              />
            </Field>
            <Field label="Position mode">
              <Segmented
                value={hedgeMode ? "hedge" : "oneway"}
                onChange={(v) => setLiveExec({ hedgeMode: v === "hedge" })}
                options={[
                  { id: "hedge", label: "Hedge L+S" },
                  { id: "oneway", label: "One-way" },
                ]}
              />
            </Field>
            <Field label="Leverage">
              <Segmented
                value="max"
                onChange={() => setLiveExec({ useMaxLeverage: true, leverage: 0 })}
                options={[{ id: "max", label: "Always max" }]}
              />
            </Field>
            <Field label="Min size ratio">
              <input
                aria-label="Min size ratio"
                type="number"
                min={1}
                max={2}
                step={0.01}
                className="h-10 border border-border bg-surface px-3 text-sm"
                value={minSizeRatio}
                onChange={(e) => setLiveExec({ minSizeRatio: Number(e.target.value) })}
              />
            </Field>
          </div>
          <p className="mt-3 text-sm text-muted">
            Entries always lift to the exchange min quantity / min USDT. Cross + hedge. Every live BingX symbol is set to that contract’s maximum leverage (BTC 500x, others to their own cap) — never a 125x default.
          </p>
        </Panel>
      </div>
    </div>
  );
}
