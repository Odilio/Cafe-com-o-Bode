import React, { useRef, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { cafeAudio } from '../../game/audio';
import { InkPoint, InkStroke } from '../../game/types';

interface InkDrawingCanvasProps {
  strokes: InkStroke[];
  onAddStroke: (stroke: InkStroke) => void;
  onUndo: () => void;
  onClear: () => void;
  height?: number;
  placeholderHint?: string;
  compact?: boolean;
}

const INK_TONES = [
  { id: 'sepia', label: 'Sépia', color: '#2B1D12' },
  { id: 'carvao', label: 'Carvão', color: '#1B1A19' },
  { id: 'sanguinea', label: 'Sanguínea', color: '#6E2A21' },
] as const;

function buildSmoothSvgPath(points: InkPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export const InkDrawingCanvas: React.FC<InkDrawingCanvasProps> = ({
  strokes,
  onAddStroke,
  onUndo,
  onClear,
  height = 200,
  placeholderHint = 'Desenhe livremente com o ponteiro ou dedo sobre o papel',
  compact = false,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [inkColor, setInkColor] = useState<string>(INK_TONES[0].color);
  const [nibWidth, setNibWidth] = useState<number>(2.4);
  const [draftPoints, setDraftPoints] = useState<InkPoint[] | null>(null);
  const activePointerRef = useRef<number | null>(null);

  const toViewBoxPoint = (clientX: number, clientY: number): InkPoint | null => {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * 440;
    const y = ((clientY - rect.top) / rect.height) * height;
    return {
      x: Math.max(0, Math.min(440, Number(x.toFixed(1)))),
      y: Math.max(0, Math.min(height, Number(y.toFixed(1)))),
    };
  };

  const commitDraft = (points: InkPoint[] | null) => {
    if (points && points.length >= 2) {
      onAddStroke({
        id: `stroke_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
        color: inkColor,
        width: nibWidth,
        points,
      });
    }
    setDraftPoints(null);
    activePointerRef.current = null;
  };

  return (
    <div className="space-y-2" data-testid="ink-drawing-canvas-wrapper">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#59442d]">
        <div className="flex items-center gap-2">
          {INK_TONES.map((tone) => (
            <button
              key={tone.id}
              type="button"
              onClick={() => setInkColor(tone.color)}
              aria-pressed={inkColor === tone.color}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-[2px] border transition-colors cursor-pointer whitespace-nowrap ${
                inkColor === tone.color
                  ? 'border-[#5a3c1f] bg-[#d4c2a3] text-[#23160c] font-medium'
                  : 'border-[#8e6b3e]/30 bg-transparent text-[#5a452e] hover:bg-[#d9c9ac]'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full inline-block"
                style={{ backgroundColor: tone.color }}
              />
              {tone.label}
            </button>
          ))}
          {!compact && (
            <div className="flex items-center gap-1 ml-1 pl-2 border-l border-[#8e6b3e]/30">
              <button
                type="button"
                onClick={() => setNibWidth(1.8)}
                aria-pressed={nibWidth === 1.8}
                className={`px-2 py-1 rounded-[2px] cursor-pointer transition-colors ${
                  nibWidth === 1.8 ? 'bg-[#d4c2a3] text-[#23160c] font-medium' : 'hover:bg-[#d9c9ac]'
                }`}
              >
                Fino
              </button>
              <button
                type="button"
                onClick={() => setNibWidth(3.4)}
                aria-pressed={nibWidth === 3.4}
                className={`px-2 py-1 rounded-[2px] cursor-pointer transition-colors ${
                  nibWidth === 3.4 ? 'bg-[#d4c2a3] text-[#23160c] font-medium' : 'hover:bg-[#d9c9ac]'
                }`}
              >
                Cheio
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={strokes.length === 0}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#4a3520] hover:bg-[#d4c2a3] disabled:opacity-40 rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Desfazer
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={strokes.length === 0}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-[#5d3326] hover:bg-[#d9c0b0] disabled:opacity-40 rounded-[2px] cursor-pointer disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Limpar
          </button>
        </div>
      </div>

      <div
        className="relative rounded-[2px] border border-[#8e6b3e]/45 overflow-hidden select-none touch-none"
        style={{
          background:
            'radial-gradient(circle at 30% 25%, #efe5cf 0%, #e4d5b8 65%, #d8c6a5 100%)',
          boxShadow: 'inset 0 2px 10px rgba(48, 32, 16, 0.14)',
        }}
      >
        <svg
          ref={svgRef}
          data-testid="ink-drawing-svg"
          viewBox={`0 0 440 ${height}`}
          className="w-full block cursor-crosshair"
          style={{ height: `${height}px` }}
          onPointerDown={(e) => {
            const pt = toViewBoxPoint(e.clientX, e.clientY);
            if (!pt) return;
            activePointerRef.current = e.pointerId;
            setDraftPoints([pt]);
            cafeAudio.playPenScratch();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
          }}
          onPointerMove={(e) => {
            if (activePointerRef.current !== e.pointerId) return;
            const pt = toViewBoxPoint(e.clientX, e.clientY);
            if (!pt) return;
            setDraftPoints((prev) => {
              if (!prev) return [pt];
              const last = prev[prev.length - 1];
              if (Math.hypot(pt.x - last.x, pt.y - last.y) < 2.2) return prev;
              cafeAudio.playPenScratch();
              return [...prev, pt];
            });
          }}
          onPointerUp={(e) => {
            if (activePointerRef.current !== e.pointerId) return;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
              // Ignore
            }
            commitDraft(draftPoints);
          }}
          onPointerCancel={() => {
            commitDraft(draftPoints);
          }}
        >
          {/* Delicate aged ruled paper lines */}
          {Array.from({ length: Math.floor(height / 28) }).map((_, i) => (
            <line
              key={i}
              x1="14"
              y1={(i + 1) * 28}
              x2="426"
              y2={(i + 1) * 28}
              stroke="#8e6b3e"
              strokeWidth="0.6"
              opacity="0.16"
            />
          ))}

          {strokes.map((stroke) => (
            <path
              key={stroke.id}
              d={buildSmoothSvgPath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.9"
            />
          ))}

          {draftPoints && draftPoints.length >= 2 && (
            <path
              d={buildSmoothSvgPath(draftPoints)}
              fill="none"
              stroke={inkColor}
              strokeWidth={nibWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.88"
            />
          )}
        </svg>

        {strokes.length === 0 && !draftPoints && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
            <span className="font-serif-editorial italic text-xs text-[#70593d]/80">
              {placeholderHint}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
