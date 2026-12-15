import React, { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2, VideoOff } from 'lucide-react';
import { uploadService } from '../api';

async function compressSourceToBlob(source, naturalWidth, naturalHeight) {
  const maxWidth = 1024;
  const scale = naturalWidth > maxWidth ? maxWidth / naturalWidth : 1;
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo procesar la imagen en el navegador.');
  }
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('No se pudo generar el archivo de imagen.'));
      },
      'image/jpeg',
      0.82
    );
  });
}

function fileToCompressedFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = async () => {
        try {
          const blob = await compressSourceToBlob(img, img.naturalWidth, img.naturalHeight);
          const safeName = `${(file.name || 'evidencia').replace(/\.[^.]+$/, '')}.jpg`;
          resolve(new File([blob], safeName, { type: 'image/jpeg' }));
        } catch (err) {
          reject(err);
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export default function PhotoCaptureField({
  id,
  label,
  hint,
  readyText = 'Fotografía cargada correctamente',
  value,
  onChange,
  onUploadingChange,
  disabled = false,
}) {
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const setBusy = (state) => {
    setProcessing(state);
    if (onUploadingChange) onUploadingChange(state);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  const handleOpenCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Tu navegador no admite cámara en vivo; usa "Subir fotografía".');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'No se detectó cámara disponible o falta permiso. Puedes subir una imagen desde tu dispositivo.'
      );
    }
  };

  const handleSnapFromVideo = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Espera un instante a que la cámara cargue la imagen.');
      return;
    }
    setBusy(true);
    setCameraError('');
    try {
      const blob = await compressSourceToBlob(video, video.videoWidth, video.videoHeight);
      const file = new File([blob], `captura-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const uploaded = await uploadService.uploadFile(file);
      onChange(uploaded.url);
      stopCamera();
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Error al capturar la fotografía.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = async (e) => {
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    setBusy(true);
    setCameraError('');
    try {
      const compressed = await fileToCompressedFile(rawFile);
      const uploaded = await uploadService.uploadFile(compressed);
      onChange(uploaded.url);
      stopCamera();
    } catch {
      try {
        const uploaded = await uploadService.uploadFile(rawFile);
        onChange(uploaded.url);
        stopCamera();
      } catch (err) {
        setCameraError(
          err instanceof Error ? err.message : 'No se pudo subir la imagen seleccionada.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="block text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7]"
        >
          {label}
        </label>
        {hint && (
          <span className="text-[11px] text-[#6e6e73] dark:text-[#a1a1a6]">{hint}</span>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        disabled={disabled || processing}
        onChange={handleFileChange}
        className="sr-only"
      />

      {cameraOpen ? (
        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.12] bg-[#0b0c0e] overflow-hidden space-y-2 p-2">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full max-h-52 object-cover rounded-lg bg-black"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={stopCamera}
              className="h-9 px-3 rounded-[9px] bg-white/10 hover:bg-white/18 text-[12px] font-medium text-white inline-flex items-center gap-1.5 pressable"
            >
              <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cerrar cámara</span>
            </button>
            <button
              type="button"
              disabled={processing}
              onClick={handleSnapFromVideo}
              className="h-9 px-3.5 rounded-[9px] bg-[#0071e3] hover:bg-[#0077ed] dark:bg-[#0a84ff] dark:hover:bg-[#2b96ff] text-[12px] font-medium text-white inline-flex items-center gap-1.5 pressable disabled:opacity-50"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{processing ? 'Guardando...' : 'Capturar foto'}</span>
            </button>
          </div>
        </div>
      ) : value ? (
        <div className="rounded-xl border border-black/[0.08] dark:border-white/[0.10] bg-white dark:bg-[#1e2024] p-2.5 flex items-center gap-3">
          <img
            src={value}
            alt={label}
            className="h-16 w-24 rounded-[9px] object-cover border border-black/[0.06] dark:border-white/[0.08] shrink-0 bg-[#efeff4] dark:bg-[#16171a]"
          />
          <div className="flex-1 min-w-0">
            <p className="text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] truncate">
              {readyText}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              <button
                type="button"
                disabled={disabled || processing}
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-2.5 rounded-[8px] border border-black/[0.08] dark:border-white/[0.12] bg-[#f5f5f7] dark:bg-[#23252a] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35] text-[11px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] pressable"
              >
                Reemplazar
              </button>
              <button
                type="button"
                disabled={disabled || processing}
                onClick={handleOpenCamera}
                className="h-8 px-2.5 rounded-[8px] border border-black/[0.08] dark:border-white/[0.12] bg-[#f5f5f7] dark:bg-[#23252a] hover:bg-[#e5e5ea] dark:hover:bg-[#2c2e35] text-[11px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-1 pressable"
              >
                <Camera className="w-3.5 h-3.5 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
                <span>Cámara</span>
              </button>
              <button
                type="button"
                disabled={disabled || processing}
                onClick={() => onChange('')}
                className="h-8 px-2.5 rounded-[8px] text-[11px] font-medium text-[#d70015] dark:text-[#ff6961] hover:bg-[#ffebea] dark:hover:bg-[#ff453a]/15 inline-flex items-center gap-1 pressable"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Quitar</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled || processing}
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-3.5 rounded-[10px] border border-dashed border-black/[0.16] dark:border-white/[0.20] bg-white/80 dark:bg-[#1c1e22] hover:border-[#0071e3] dark:hover:border-[#0a84ff] text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-2 pressable disabled:opacity-50"
          >
            <ImagePlus className="w-4 h-4 text-[#0071e3] dark:text-[#0a84ff]" aria-hidden="true" />
            <span>{processing ? 'Subiendo...' : 'Subir fotografía'}</span>
          </button>

          <button
            type="button"
            disabled={disabled || processing}
            onClick={handleOpenCamera}
            className="h-10 px-3.5 rounded-[10px] border border-black/[0.08] dark:border-white/[0.12] bg-white dark:bg-[#2c2e35] hover:bg-[#fafafa] dark:hover:bg-[#363840] text-[12px] font-medium text-[#1d1d1f] dark:text-[#f5f5f7] inline-flex items-center gap-2 pressable disabled:opacity-50"
          >
            <Camera className="w-4 h-4 text-[#6e6e73] dark:text-[#a1a1a6]" aria-hidden="true" />
            <span>Usar cámara</span>
          </button>
        </div>
      )}

      {cameraError && (
        <p className="text-[11px] font-medium text-[#b25000] dark:text-[#ff9f0a]" role="status">
          {cameraError}
        </p>
      )}
    </div>
  );
}
