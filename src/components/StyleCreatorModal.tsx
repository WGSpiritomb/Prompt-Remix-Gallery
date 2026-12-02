import { useState, useEffect, useMemo } from 'react';
import {
  Dices,
  Lock,
  Unlock,
  RotateCcw,
  Copy,
  Check,
  Plus,
  X,
  Search,
  Sliders,
} from 'lucide-react';
import { StylePreset } from '../types';
import { getAllUniqueArtists } from '../utils/tagExtractor';
import {
  pickThreeRandomArtists,
  pickSingleRandomArtist,
  buildThreeArtistMixPrompt,
  buildThreeArtistPresetName,
  buildThreeArtistNegativePrompt,
  ThreeArtistBlendMode,
  isFusionPreset,
  getArtistUsageMap,
  getArtistUsageForName,
} from '../utils/styleCombiner';

interface StyleCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  presets: StylePreset[];
  onSavePreset: (newPreset: Omit<StylePreset, 'id' | 'createdAt'>) => void;
  onCopyText: (text: string, label: string) => void;
}

export function StyleCreatorModal({
  isOpen,
  onClose,
  presets,
  onSavePreset,
  onCopyText,
}: StyleCreatorModalProps) {
  const hasFusions = useMemo(() => {
    return presets.some((p) => isFusionPreset(p));
  }, [presets]);

  const [artistSource, setArtistSource] = useState<'all' | 'fusions'>('all');

  // All unique artists available across the library mixes (strictly no traditional artists)
  const allUniqueArtists = useMemo(() => {
    const targetPresets =
      artistSource === 'fusions' && hasFusions
        ? presets.filter((p) => isFusionPreset(p))
        : presets;
    return getAllUniqueArtists(targetPresets);
  }, [presets, artistSource, hasFusions]);

  // Usage counts for every artist across existing mixes & fusions
  const artistUsageMap = useMemo(() => getArtistUsageMap(presets), [presets]);

  const maxObservedUsage = useMemo(() => {
    let max = 0;
    for (const artist of allUniqueArtists) {
      const stats = getArtistUsageForName(artist, artistUsageMap);
      if (stats.total > max) max = stats.total;
    }
    return max;
  }, [allUniqueArtists, artistUsageMap]);

  // Slider max notch represents "All (no limit)"; values 1..(sliderMax-1) represent "used under N"
  const sliderMax = Math.max(3, maxObservedUsage) + 1;
  const [maxUsageLimit, setMaxUsageLimit] = useState<number | null>(null);

  const isUsageFilterActive = maxUsageLimit !== null && maxUsageLimit < sliderMax;
  const usageSliderValue = isUsageFilterActive ? maxUsageLimit : sliderMax;

  // Artists eligible under the usage threshold slider
  const eligibleArtists = useMemo(() => {
    if (!isUsageFilterActive || maxUsageLimit === null) return allUniqueArtists;
    return allUniqueArtists.filter(
      (artist) => getArtistUsageForName(artist, artistUsageMap).total < maxUsageLimit
    );
  }, [allUniqueArtists, artistUsageMap, isUsageFilterActive, maxUsageLimit]);

  // Pool to pick random rolls from (respects slider filter; falls back gracefully if empty)
  const rollPool = eligibleArtists.length > 0 ? eligibleArtists : allUniqueArtists;

  // 3 Artist Slots state
  const [artists, setArtists] = useState<[string, string, string]>(() => {
    return pickThreeRandomArtists(allUniqueArtists);
  });

  // Locked slots (true = locked, won't change on global roll)
  const [locked, setLocked] = useState<[boolean, boolean, boolean]>([false, false, false]);

  // Mix mode
  const [blendMode, setBlendMode] = useState<ThreeArtistBlendMode>('clean');

  // Weights for weighted mode
  const [weights] = useState<[number, number, number]>([1.1, 1.0, 0.9]);

  // Optional subject
  const [subject, setSubject] = useState('');

  // Optional quality boost
  const [qualityBoost, setQualityBoost] = useState(false);

  // Preset custom name & negative prompt
  const [presetName, setPresetName] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');

  // Search dropdown selector for each slot
  const [activeSlotSearch, setActiveSlotSearch] = useState<number | null>(null);
  const [slotSearchQuery, setSlotSearchQuery] = useState('');

  // UI status
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isRolling, setIsRolling] = useState(false);

  // Initialize when opening
  useEffect(() => {
    if (isOpen) {
      if (!artists[0] || !artists[1] || !artists[2]) {
        const fresh = pickThreeRandomArtists(rollPool);
        setArtists(fresh);
        setPresetName(buildThreeArtistPresetName(fresh));
        setNegativePrompt(buildThreeArtistNegativePrompt(presets, fresh));
      } else if (!presetName) {
        setPresetName(buildThreeArtistPresetName(artists));
        setNegativePrompt(buildThreeArtistNegativePrompt(presets, artists));
      }
      setSavedSuccess(false);
    }
  }, [isOpen, rollPool]);

  const updateGeneratedFields = (newArtists: [string, string, string]) => {
    setPresetName(buildThreeArtistPresetName(newArtists));
    setNegativePrompt(buildThreeArtistNegativePrompt(presets, newArtists));
    setSavedSuccess(false);
  };

  // Roll all 3 artists (respecting locks & usage limit slider)
  const handleRollAll = () => {
    setIsRolling(true);
    const lockedValues: (string | null)[] = [
      locked[0] ? artists[0] : null,
      locked[1] ? artists[1] : null,
      locked[2] ? artists[2] : null,
    ];

    const newPicked = pickThreeRandomArtists(rollPool, lockedValues);
    setArtists(newPicked);
    updateGeneratedFields(newPicked);

    setTimeout(() => setIsRolling(false), 250);
  };

  // Re-roll a single slot (respecting usage limit slider)
  const handleRollSlot = (slotIndex: 0 | 1 | 2) => {
    const currentOthers = artists.filter((_, idx) => idx !== slotIndex);
    const newArtist = pickSingleRandomArtist(rollPool, currentOthers);
    const updated: [string, string, string] = [...artists];
    updated[slotIndex] = newArtist;
    setArtists(updated);
    updateGeneratedFields(updated);
  };

  const handleToggleLock = (slotIndex: 0 | 1 | 2) => {
    setLocked((prev) => {
      const next: [boolean, boolean, boolean] = [...prev];
      next[slotIndex] = !next[slotIndex];
      return next;
    });
  };

  const handleSelectArtistForSlot = (slotIndex: 0 | 1 | 2, artist: string) => {
    const updated: [string, string, string] = [...artists];
    updated[slotIndex] = artist;
    setArtists(updated);
    updateGeneratedFields(updated);
    setActiveSlotSearch(null);
    setSlotSearchQuery('');
  };

  const generatedPrompt = useMemo(() => {
    if (!artists[0] || !artists[1] || !artists[2]) return '';
    return buildThreeArtistMixPrompt({
      artists,
      mode: blendMode,
      weights,
      subject,
      qualityBoost,
    });
  }, [artists, blendMode, weights, subject, qualityBoost]);

  const handleSave = () => {
    if (!generatedPrompt) return;

    const newPresetData: Omit<StylePreset, 'id' | 'createdAt'> = {
      name: presetName.trim() || buildThreeArtistPresetName(artists),
      prompt: generatedPrompt,
      negative_prompt: negativePrompt.trim(),
      favorite: true,
      isCombined: false,
      isFusion: false,
      derivedArtists: artists.map((a) => a.trim()),
      derivedTags: ['3-artist mix', 'trio', blendMode],
    };

    onSavePreset(newPresetData);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
    }, 2200);
  };

  const handleCopy = () => {
    onCopyText(generatedPrompt, '3-Artist Mix prompt copied');
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  // Filtered artists for search dropdown (already filtered by usage slider)
  const filteredArtistsForSlot = useMemo(() => {
    const list = eligibleArtists;
    if (!slotSearchQuery.trim()) return list.slice(0, 50);
    const q = slotSearchQuery.toLowerCase();
    return list.filter((a) => a.toLowerCase().includes(q)).slice(0, 50);
  }, [eligibleArtists, slotSearchQuery]);

  if (!isOpen) return null;

  const formatUsageSummary = (total: number, mixes: number, fusions: number) => {
    if (total === 0) return 'Unused (0 mixes or fusions)';
    const parts: string[] = [];
    if (mixes > 0) parts.push(`${mixes} mix${mixes === 1 ? '' : 'es'}`);
    if (fusions > 0) parts.push(`${fusions} fusion${fusions === 1 ? '' : 's'}`);
    return `Used in ${total} (${parts.join(' · ')})`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#09090b] border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl shadow-black"
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-white tracking-tight">
              3-Artist Style Creator
            </h2>
            <span className="text-xs text-zinc-500 tabular-nums hidden sm:inline">
              {eligibleArtists.length} of {allUniqueArtists.length} artists
            </span>
          </div>

          <button
            id="close-style-creator-btn"
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
            aria-label="Close style creator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Top Controls: Source + Usage Cap Slider + Roll Button */}
          <div className="p-3.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                <span className="tabular-nums">
                  Pool: <strong className="text-white font-semibold">{eligibleArtists.length}</strong>{' '}
                  {isUsageFilterActive && (
                    <span className="text-zinc-500">/ {allUniqueArtists.length} </span>
                  )}
                  artists
                </span>

                {hasFusions && (
                  <div className="flex items-center p-0.5 rounded-lg bg-black border border-zinc-800 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setArtistSource('all')}
                      className={`px-2 py-0.5 rounded-md transition-colors ${
                        artistSource === 'all'
                          ? 'bg-zinc-800 text-white font-medium'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setArtistSource('fusions')}
                      className={`px-2 py-0.5 rounded-md transition-colors ${
                        artistSource === 'fusions'
                          ? 'bg-zinc-800 text-white font-medium'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      From Fusions
                    </button>
                  </div>
                )}
              </div>

              <button
                id="roll-three-artists-btn"
                type="button"
                onClick={handleRollAll}
                disabled={isRolling || rollPool.length === 0}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-zinc-100 hover:bg-white text-black disabled:opacity-40 transition-colors ${
                  isRolling ? 'opacity-80' : ''
                }`}
              >
                <Dices className="w-4 h-4" />
                <span>Roll 3 Random Artists</span>
              </button>
            </div>

            {/* Artist Usage Limit Slider */}
            <div className="pt-2.5 border-t border-zinc-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 text-xs">
                <Sliders className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="text-zinc-300 font-medium">
                  Max Mix/Fusion Usage:
                </span>
                <span className="text-xs font-mono tabular-nums text-indigo-300">
                  {isUsageFilterActive
                    ? usageSliderValue === 1
                      ? 'Under 1 (0 only)'
                      : `Under ${usageSliderValue} uses`
                    : 'All artists (no limit)'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-1 sm:max-w-xs">
                <input
                  id="artist-usage-limit-slider"
                  type="range"
                  min={1}
                  max={sliderMax}
                  step={1}
                  value={usageSliderValue}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    setMaxUsageLimit(val >= sliderMax ? null : val);
                  }}
                  className="w-full accent-indigo-500 cursor-pointer"
                  aria-label="Only include artists used under a certain number of mixes or fusions"
                />
                {isUsageFilterActive && (
                  <button
                    type="button"
                    onClick={() => setMaxUsageLimit(null)}
                    className="text-[11px] text-zinc-400 hover:text-white shrink-0"
                  >
                    All
                  </button>
                )}
              </div>
            </div>

            {isUsageFilterActive && eligibleArtists.length < 3 && (
              <p className="text-[11px] text-amber-400">
                {eligibleArtists.length === 0
                  ? `No artists have fewer than ${usageSliderValue} uses. Raise the slider to roll.`
                  : `Only ${eligibleArtists.length} artist${eligibleArtists.length === 1 ? '' : 's'} under ${usageSliderValue} uses; rolling may repeat if under 3.`}
              </p>
            )}
          </div>

          {/* 3 Artist Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {([0, 1, 2] as const).map((slotIndex) => {
              const artist = artists[slotIndex];
              const isSlotLocked = locked[slotIndex];
              const isSearchOpen = activeSlotSearch === slotIndex;
              const usage = getArtistUsageForName(artist, artistUsageMap);

              return (
                <div
                  key={slotIndex}
                  className={`relative flex flex-col justify-between p-3.5 rounded-xl border bg-zinc-950 transition-colors ${
                    isSlotLocked
                      ? 'border-amber-500/50 ring-1 ring-amber-500/15'
                      : 'border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  {/* Card Header: Slot Label & Action buttons */}
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                      Artist {slotIndex + 1}
                    </span>

                    <div className="flex items-center gap-0.5">
                      <button
                        id={`lock-slot-${slotIndex}`}
                        type="button"
                        onClick={() => handleToggleLock(slotIndex)}
                        className={`p-1.5 rounded-md transition-colors ${
                          isSlotLocked
                            ? 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
                            : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                        }`}
                        title={isSlotLocked ? 'Unlock artist' : 'Lock artist'}
                      >
                        {isSlotLocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>

                      <button
                        id={`reroll-slot-${slotIndex}`}
                        type="button"
                        onClick={() => handleRollSlot(slotIndex)}
                        disabled={isSlotLocked || rollPool.length === 0}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-zinc-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        title="Re-roll this artist"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>

                      <button
                        id={`swap-slot-${slotIndex}`}
                        type="button"
                        onClick={() => {
                          setActiveSlotSearch(isSearchOpen ? null : slotIndex);
                          setSlotSearchQuery('');
                        }}
                        className={`p-1.5 rounded-md transition-colors ${
                          isSearchOpen
                            ? 'bg-zinc-800 text-white'
                            : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                        }`}
                        title="Pick artist from library"
                      >
                        <Search className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Artist Display Name */}
                  <div className="my-1.5">
                    <p className="text-sm font-semibold text-white break-words">
                      {artist || 'Select Artist'}
                    </p>
                  </div>

                  {/* Usage count metadata (unboxed text, tabular numerals) */}
                  <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
                    <span className="truncate">
                      {formatUsageSummary(usage.total, usage.mixes, usage.fusions)}
                    </span>
                    {blendMode === 'weighted' && (
                      <span className="font-mono text-indigo-300 shrink-0 ml-1">
                        {weights[slotIndex].toFixed(1)}x
                      </span>
                    )}
                  </div>

                  {/* Search Dropdown Popup */}
                  {isSearchOpen && (
                    <div className="absolute inset-x-0 top-full mt-1.5 z-30 p-2 rounded-xl bg-zinc-950 border border-zinc-700 shadow-2xl shadow-black">
                      <div className="relative mb-2">
                        <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-zinc-500" />
                        <input
                          type="text"
                          value={slotSearchQuery}
                          onChange={(e) => setSlotSearchQuery(e.target.value)}
                          placeholder="Search eligible artists..."
                          autoFocus
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-black border border-zinc-800 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600"
                        />
                      </div>
                      <div className="max-h-48 overflow-y-auto divide-y divide-zinc-900 pr-0.5">
                        {filteredArtistsForSlot.length === 0 ? (
                          <p className="py-4 text-center text-xs text-zinc-500">
                            No artists match the search and usage filter.
                          </p>
                        ) : (
                          filteredArtistsForSlot.map((cand) => {
                            const candUsage = getArtistUsageForName(cand, artistUsageMap);
                            const isCurrent = cand.toLowerCase() === artist.toLowerCase();
                            return (
                              <button
                                key={cand}
                                type="button"
                                onClick={() => handleSelectArtistForSlot(slotIndex, cand)}
                                className={`w-full text-left px-2.5 py-1.5 text-xs transition-colors flex items-center justify-between gap-2 ${
                                  isCurrent
                                    ? 'bg-zinc-900 text-white font-semibold'
                                    : 'text-zinc-300 hover:bg-zinc-900/70 hover:text-white'
                                }`}
                              >
                                <span className="truncate">{cand}</span>
                                <span className="flex items-center gap-1.5 shrink-0 text-[11px] font-mono tabular-nums text-zinc-500">
                                  <span>{candUsage.total}</span>
                                  {isCurrent && <Check className="w-3 h-3 text-indigo-400" />}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Mix Format & Subject */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-zinc-800/80">
            <div className="md:col-span-6 space-y-2">
              <label className="block text-xs font-medium text-zinc-300">Blend Format</label>
              <div className="grid grid-cols-4 p-1 rounded-lg bg-zinc-950 border border-zinc-800">
                {(
                  [
                    { mode: 'clean', label: 'Clean' },
                    { mode: 'art_by', label: 'Art by' },
                    { mode: 'weighted', label: 'Weighted' },
                    { mode: 'alternating', label: 'Step' },
                  ] as const
                ).map(({ mode, label }) => (
                  <button
                    key={mode}
                    id={`blend-mode-${mode}`}
                    type="button"
                    onClick={() => setBlendMode(mode)}
                    className={`py-1.5 px-2 rounded-md text-xs font-medium transition-colors truncate ${
                      blendMode === mode
                        ? 'bg-zinc-800 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-6 space-y-2">
              <label className="block text-xs font-medium text-zinc-300">
                Subject <span className="text-zinc-500 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Leave blank for pure style output..."
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 focus:border-zinc-600 rounded-lg text-xs text-white placeholder-zinc-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-12">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={qualityBoost}
                  onChange={(e) => setQualityBoost(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-zinc-700 text-indigo-600 focus:ring-0 bg-zinc-950"
                />
                <span>Append quality boost (masterpiece, highly detailed, sharp focus, 8k resolution)</span>
              </label>
            </div>
          </div>

          {/* Generated Prompt Output Section */}
          <div className="space-y-3 pt-3 border-t border-zinc-800/80">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-zinc-300">Mixed Positive Prompt</label>
              <span className="text-[11px] text-zinc-500 tabular-nums">
                {generatedPrompt.length} chars · {generatedPrompt ? generatedPrompt.split(',').length : 0} tokens
              </span>
            </div>

            <div className="relative p-3.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <p className="text-xs font-mono text-zinc-200 leading-relaxed pr-10 select-all">
                {generatedPrompt}
              </p>

              <button
                id="copy-mix-prompt-btn"
                type="button"
                onClick={handleCopy}
                className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
                title="Copy Prompt"
              >
                {copiedPrompt ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-medium text-zinc-400 block mb-1">
                  Preset Name
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Style Preset Name"
                  className="w-full px-3 py-1.5 bg-zinc-950 border border-zinc-800 focus:border-zinc-600 rounded-lg text-xs text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-zinc-400 block mb-1">
                  Negative Prompt
                </label>
                <input
                  type="text"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="Negative prompt tokens"
                  className="w-full px-3 py-1.5 bg-zinc-950 border border-zinc-800 focus:border-zinc-600 rounded-lg text-xs text-zinc-300 font-mono focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-zinc-800 bg-black/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            id="roll-again-mix-btn"
            type="button"
            onClick={handleRollAll}
            disabled={rollPool.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-300 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 disabled:opacity-40 transition-colors"
          >
            <Dices className="w-3.5 h-3.5" />
            <span>Roll Next Trio</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              id="copy-mix-btn-footer"
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-200 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 transition-colors"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Prompt</span>
                </>
              )}
            </button>

            <button
              id="save-style-preset-btn"
              type="button"
              onClick={handleSave}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                savedSuccess
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-indigo-600 hover:bg-indigo-500'
              }`}
            >
              {savedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Saved to Styles</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save as Style Preset</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
