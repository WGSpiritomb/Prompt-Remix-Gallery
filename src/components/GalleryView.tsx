import { Pencil, Trash2, Sparkles } from 'lucide-react';
import { StylePreset } from '../types';
import { ImageWithFallback } from './ArtworkPlaceholder';

interface GalleryViewProps {
  presets: StylePreset[];
  selectedSlotAId?: string | null;
  selectedSlotBId?: string | null;
  onOpenLightbox: (preset: StylePreset) => void;
  onEditPreset: (preset: StylePreset) => void;
  onDeletePreset: (id: string) => void;
  onDuplicatePreset?: (preset: StylePreset) => void;
  onToggleFavorite?: (id: string) => void;
  onSelectArtist?: (artist: string) => void;
  onSelectTag?: (tag: string) => void;
  onOpenCombiner?: (preset: StylePreset) => void;
  onToggleSelectForFusion?: (preset: StylePreset) => void;
  onCopyText?: (text: string, label: string) => void;
}

export function GalleryView({
  presets,
  selectedSlotAId,
  selectedSlotBId,
  onOpenLightbox,
  onEditPreset,
  onDeletePreset,
}: GalleryViewProps) {
  if (presets.length === 0) {
    return (
      <div className="text-center py-20 bg-zinc-950 rounded-2xl border border-zinc-800 p-8">
        <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto mb-3 text-zinc-500">
          <Sparkles className="w-5 h-5 text-indigo-400" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-200">No styles or mixes found</h3>
        <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
          Try clearing filters or search queries, or mix new styles using the Style Creator.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {presets.map((preset) => {
        const isSelectedA = selectedSlotAId === preset.id;
        const isSelectedB = selectedSlotBId === preset.id;

        return (
          <div
            key={preset.id}
            id={`preset-card-${preset.id}`}
            className={`group flex flex-col bg-zinc-950 rounded-xl border transition-colors overflow-hidden ${
              isSelectedA
                ? 'border-indigo-500 ring-1 ring-indigo-500/40'
                : isSelectedB
                ? 'border-purple-500 ring-1 ring-purple-500/40'
                : 'border-zinc-800 hover:border-zinc-700'
            }`}
          >
            {/* Visual Thumbnail / Preview */}
            <div className="relative aspect-[4/3] w-full bg-black overflow-hidden">
              <ImageWithFallback
                src={preset.image_url}
                alt={preset.name}
                name={preset.name}
                artists={preset.derivedArtists}
                tags={preset.derivedTags}
                className="w-full h-full"
                onClick={() => onOpenLightbox(preset)}
              />
            </div>

            {/* Minimal Card Footer: Name + Edit Pencil + Delete Icon */}
            <div className="px-3 py-2.5 flex items-center justify-between gap-2 border-t border-zinc-800/80">
              <h3
                onClick={() => onOpenLightbox(preset)}
                className="text-sm font-medium text-zinc-100 hover:text-white cursor-pointer truncate transition-colors"
                title={preset.name}
              >
                {preset.name}
              </h3>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  id={`card-edit-btn-${preset.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditPreset(preset);
                  }}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
                  title="Edit"
                  aria-label={`Edit ${preset.name}`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  id={`card-bottom-delete-btn-${preset.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePreset(preset.id);
                  }}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                  title="Delete"
                  aria-label={`Delete ${preset.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
