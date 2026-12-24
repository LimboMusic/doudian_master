import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import type { LightboxItem } from '../types';

interface Props {
  items: LightboxItem[];
  index: number | null;
  onClose: () => void;
  onChangeIndex: (nextIndex: number) => void;
}

export function LightboxModal({ items, index, onClose, onChangeIndex }: Props) {
  const isOpen = index !== null && items.length > 0 && index >= 0 && index < items.length;
  const current = isOpen ? items[index] : null;
  const canNavigate = items.length > 1;

  useEffect(() => {
    if (!isOpen || index === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && canNavigate) {
        onChangeIndex((index - 1 + items.length) % items.length);
      } else if (e.key === 'ArrowRight' && canNavigate) {
        onChangeIndex((index + 1) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, index, items.length, canNavigate, onClose, onChangeIndex]);

  if (!isOpen || !current || index === null) return null;

  const goPrev = () => onChangeIndex((index - 1 + items.length) % items.length);
  const goNext = () => onChangeIndex((index + 1) % items.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 p-4 backdrop-blur-sm md:p-6"
      onClick={onClose}
    >
      {/* Top right controls */}
      <div
        className="absolute right-4 top-4 flex items-center gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
          {index + 1} / {items.length}
        </span>
        <a
          href={current.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/25"
        >
          新标签打开原图
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
        <button
          type="button"
          onClick={onClose}
          title="关闭 (Esc)"
          className="rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Left arrow */}
      {canNavigate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goPrev();
          }}
          title="上一张 (←)"
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25 md:left-6"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}

      {/* Right arrow */}
      {canNavigate && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            goNext();
          }}
          title="下一张 (→)"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white transition hover:bg-white/25 md:right-6"
        >
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      {/* Main image & caption */}
      <div
        className="flex max-h-[92vh] max-w-5xl flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={current.url}
          alt={current.title}
          className="max-h-[76vh] max-w-full rounded-xl object-contain shadow-2xl"
        />
        <div className="max-w-3xl rounded-xl bg-black/70 px-4 py-2.5 text-center text-[13px] text-white shadow-lg">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {current.badge && (
              <span className="rounded bg-rose-500 px-1.5 py-0.5 text-[10.5px] font-bold">
                {current.badge}
              </span>
            )}
            <strong className="font-semibold">{current.title}</strong>
          </div>
          {current.desc && (
            <div className="mt-1 text-xs text-slate-300">{current.desc}</div>
          )}
          <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-300">
            {current.fileName && <span className="font-mono text-slate-400">{current.fileName}</span>}
            {current.sourceUrl && /^https?:\/\//i.test(current.sourceUrl) && (
              <a
                href={current.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline"
              >
                打开来源链接
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
