import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Undo2 } from 'lucide-react';
import { DOODLE_MAX_LENGTH } from '../../utils/guestbookLogic';

interface Stroke {
  color: string;
  size: number;
  points: { x: number; y: number }[];
}

interface DoodleCanvasProps {
  value: string;
  onChange: (dataUrl: string) => void;
}

const PEN_SWATCHES = [
  { label: 'Dusty Rose', color: '#B76E79' },
  { label: 'Blush Berry', color: '#D77DAA' },
  { label: 'Espresso Ink', color: '#49372D' },
  { label: 'Forest Sage', color: '#344E41' },
  { label: 'Warm Cocoa', color: '#795548' },
] as const;

const BRUSH_SIZES = [
  { label: 'Fine', size: 2.5 },
  { label: 'Medium', size: 5 },
  { label: 'Bold', size: 8.5 },
] as const;

const CANVAS_W = 480;
const CANVAS_H = 180;

export const DoodleCanvas: React.FC<DoodleCanvasProps> = ({ value, onChange }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Stroke[]>([]);
  const activeStrokeRef = useRef<Stroke | null>(null);
  const [strokeCount, setStrokeCount] = useState(0);
  const [penColor, setPenColor] = useState<string>(PEN_SWATCHES[0].color);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].size);

  const redrawCanvas = (strokes: Stroke[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Warm ivory drawing sheet background
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // Subtle cream dot-grid inside the doodle pad
    ctx.fillStyle = 'rgba(183, 110, 121, 0.16)';
    for (let y = 20; y < CANVAS_H; y += 22) {
      for (let x = 20; x < CANVAS_W; x += 22) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    for (const stroke of strokes) {
      if (stroke.points.length === 0) continue;
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineWidth = stroke.size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.points.length === 1) {
        ctx.beginPath();
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
      for (let i = 1; i < stroke.points.length - 1; i++) {
        const midX = (stroke.points[i].x + stroke.points[i + 1].x) / 2;
        const midY = (stroke.points[i].y + stroke.points[i + 1].y) / 2;
        ctx.quadraticCurveTo(stroke.points[i].x, stroke.points[i].y, midX, midY);
      }
      const last = stroke.points[stroke.points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
    }
  };

  useEffect(() => {
    if (value === '' && strokesRef.current.length > 0) {
      strokesRef.current = [];
      setStrokeCount(0);
    }
    redrawCanvas(strokesRef.current);
  }, [value]);

  const exportBoundedDataUrl = (): string => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) return '';

    const candidates = [
      canvas.toDataURL('image/webp', 0.84),
      canvas.toDataURL('image/png'),
      canvas.toDataURL('image/jpeg', 0.78),
      canvas.toDataURL('image/jpeg', 0.55),
    ];
    for (const candidate of candidates) {
      if (candidate.startsWith('data:image/') && candidate.length <= DOODLE_MAX_LENGTH) {
        return candidate;
      }
    }
    return candidates[candidates.length - 1].slice(0, DOODLE_MAX_LENGTH);
  };

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * CANVAS_W,
      y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getLocalPoint(e);
    const stroke: Stroke = { color: penColor, size: brushSize, points: [pt] };
    activeStrokeRef.current = stroke;
    strokesRef.current = [...strokesRef.current, stroke];
    setStrokeCount(strokesRef.current.length);
    redrawCanvas(strokesRef.current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = getLocalPoint(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) < 1.8) return;
    pts.push(pt);
    redrawCanvas(strokesRef.current);
  };

  const finishStroke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeStrokeRef.current) return;
    e.stopPropagation();
    activeStrokeRef.current = null;
    onChange(exportBoundedDataUrl());
  };

  const handleUndo = () => {
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setStrokeCount(strokesRef.current.length);
    redrawCanvas(strokesRef.current);
    onChange(exportBoundedDataUrl());
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeStrokeRef.current = null;
    setStrokeCount(0);
    redrawCanvas([]);
    onChange('');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" role="group" aria-label="Doodle ink colors">
          {PEN_SWATCHES.map((swatch) => {
            const active = penColor === swatch.color;
            return (
              <button
                key={swatch.color}
                type="button"
                aria-label={`Select ${swatch.label} ink`}
                aria-pressed={active}
                onClick={() => setPenColor(swatch.color)}
                className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                  active ? 'scale-110 border-[#49372D] ring-2 ring-[#E8BFC5]' : 'border-[#FFFDF9] hover:scale-105'
                }`}
                style={{ backgroundColor: swatch.color }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-1" role="group" aria-label="Brush size">
          {BRUSH_SIZES.map((b) => {
            const active = brushSize === b.size;
            return (
              <button
                key={b.label}
                type="button"
                aria-pressed={active}
                onClick={() => setBrushSize(b.size)}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#B76E79] text-[#FFFDF9]'
                    : 'bg-[#F3DDE0]/60 text-[#795548] hover:bg-[#F3DDE0]'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleUndo}
            disabled={strokeCount === 0}
            aria-label="Undo last doodle stroke"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#795548] bg-[#F7EFE5] hover:bg-[#E8DED2] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleClear}
            disabled={strokeCount === 0}
            aria-label="Clear doodle"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-[#795548] bg-[#F7EFE5] hover:bg-[#F3DDE0] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      <div className="relative rounded-xl border-2 border-dashed border-[#E8BFC5] bg-[#FFFDF9] overflow-hidden shadow-inner">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          data-testid="guestbook-doodle-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className="w-full aspect-[480/180] block touch-none cursor-crosshair select-none"
        />
        {strokeCount === 0 && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-handwriting text-[#A68A78] select-none">
            Draw a little heart, star, or doodle here...
          </p>
        )}
      </div>
    </div>
  );
};
