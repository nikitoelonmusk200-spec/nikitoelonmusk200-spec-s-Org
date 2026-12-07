import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

interface MobileQrInfoResponse {
  activeUrl: string;
  appUrl: string;
  sharedUrl: string;
  sharedIsLive: boolean;
}

export function MobileAccessQRCard() {
  const [qrInfo, setQrInfo] = useState<MobileQrInfoResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const loadQrInfo = useCallback(async () => {
    const fallbackOrigin =
      typeof window !== 'undefined' ? window.location.origin : '';
    try {
      const res = await apiRequest<MobileQrInfoResponse>('/api/mobile-qr-info');
      setQrInfo(res);
    } catch {
      if (fallbackOrigin) {
        setQrInfo({
          activeUrl: fallbackOrigin,
          appUrl: fallbackOrigin,
          sharedUrl: fallbackOrigin,
          sharedIsLive: !fallbackOrigin.includes('ais-dev-'),
        });
      }
    }
  }, []);

  useEffect(() => {
    loadQrInfo();
  }, [loadQrInfo]);

  const targetUrl =
    qrInfo?.activeUrl ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  useEffect(() => {
    if (!targetUrl) return;
    let active = true;

    QRCode.toDataURL(targetUrl, {
      width: 400,
      margin: 3,
      errorCorrectionLevel: 'Q',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [targetUrl]);

  if (!targetUrl) return null;

  return (
    <div className="mx-auto w-full max-w-[280px] rounded-3xl bg-gradient-to-br from-[#045E28] via-[#0B7A37] to-[#118C42] p-5 border-2 border-[#064E23] ring-2 ring-[#FCD116]/60 shadow-lg shadow-emerald-950/15 text-center flex flex-col items-center gap-3.5">
      <div className="flex items-center justify-center gap-2.5">
        <span className="w-8 h-8 rounded-full bg-[#FCD116] text-[#064E23] flex items-center justify-center shadow-xs shrink-0">
          <QrCode className="w-4 h-4" />
        </span>
        <div className="text-left">
          <p className="text-xs font-extrabold text-white leading-tight">
            Escaneie no Telemóvel
          </p>
          <p className="text-[11px] text-emerald-100 leading-tight">
            Aponte a câmara para abrir o Guiné-Go
          </p>
        </div>
      </div>

      {/* Código QR puro preto/branco para leitura imediata pela câmara */}
      <div className="bg-white p-2.5 rounded-2xl shadow-md border-2 border-[#FCD116]/80 inline-flex items-center justify-center">
        {qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt="Código QR para abrir o Guiné-Go no telemóvel"
            className="w-44 h-44 block"
          />
        ) : (
          <div className="w-44 h-44 rounded-xl bg-gray-100 animate-pulse" />
        )}
      </div>
    </div>
  );
}
