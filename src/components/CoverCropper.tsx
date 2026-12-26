import { useEffect, useState } from 'react';

const EDGES = [['top', 'Üstten'], ['bottom', 'Alttan'], ['left', 'Soldan'], ['right', 'Sağdan']] as const;
type Crop = Record<(typeof EDGES)[number][0], number>;

/** Lets the user trim a photographed cover, then downsizes it so it fits in phone storage. */
export function CoverCropper({ file, onDone, onCancel }: { file: File; onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const [url, setUrl] = useState('');
  const [crop, setCrop] = useState<Crop>({ top: 0, bottom: 0, left: 0, right: 0 });
  const [error, setError] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  const apply = () => {
    const image = new Image();
    image.onerror = () => setError('Fotoğraf açılamadı.');
    image.onload = () => {
      const x = image.naturalWidth * crop.left / 100, y = image.naturalHeight * crop.top / 100;
      const w = image.naturalWidth * (100 - crop.left - crop.right) / 100;
      const h = image.naturalHeight * (100 - crop.top - crop.bottom) / 100;
      const scale = Math.min(1, 900 / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const context = canvas.getContext('2d');
      if (!context) { setError('Fotoğraf işlenemedi.'); return; }
      context.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
      onDone(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.src = url;
  };

  return (
    <div className="space-y-2 rounded-xl border border-[#B79A63]/40 p-3">
      <div className="relative mx-auto w-fit">
        {url && <img src={url} alt="Kırpılacak kapak" className="max-h-64 w-auto" />}
        <div aria-hidden="true" className="pointer-events-none absolute border-2 border-amber-400"
          style={{ top: crop.top + '%', bottom: crop.bottom + '%', left: crop.left + '%', right: crop.right + '%' }} />
      </div>
      {EDGES.map(([edge, label]) => (
        <label key={edge} className="flex items-center gap-2 text-xs">
          <span className="w-14">{label}</span>
          <input type="range" min={0} max={40} value={crop[edge]} className="flex-1"
            onChange={event => setCrop(old => ({ ...old, [edge]: Number(event.target.value) }))} />
        </label>
      ))}
      {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={apply} className="min-h-11 rounded-xl bg-[#742C3C] text-xs font-semibold text-white">Kapağı kaydet</button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-xl border text-xs font-semibold">Vazgeç</button>
      </div>
    </div>
  );
}
