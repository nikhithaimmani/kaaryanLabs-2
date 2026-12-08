import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Printer, ShieldAlert, X } from 'lucide-react';

interface QrPassData {
  code: string;
  qrToken: string;
  holderName: string;
  subtitle: string;
  department: string;
  gateName: string;
  status: string;
  validInfo: string;
  type: 'Visitor Pass' | 'Student Gate Pass';
}

export const QrCodeModal: React.FC<{
  pass: QrPassData | null;
  onClose: () => void;
}> = ({ pass, onClose }) => {
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    if (!pass) return;
    const payload = JSON.stringify({
      type: pass.type,
      id: pass.code,
      token: pass.qrToken,
      holder: pass.holderName,
      dept: pass.department,
    });
    QRCode.toDataURL(payload, { width: 220, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [pass]);

  if (!pass) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-slate-500">{pass.type}</p>
            <h3 className="text-base font-semibold text-slate-900 font-mono">{pass.code}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200 rounded-lg">
            {qrUrl ? (
              <img
                src={qrUrl}
                alt={`QR Pass for ${pass.holderName}`}
                className="w-44 h-44 object-contain"
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-xs text-slate-400">
                Generating QR...
              </div>
            )}
            <p className="mt-2 text-xs font-mono text-slate-500 tracking-wide">{pass.qrToken}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-slate-500">Pass Holder</p>
              <p className="font-medium text-slate-900">{pass.holderName}</p>
              <p className="text-xs text-slate-500">{pass.subtitle}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Status</p>
              <p className="font-medium text-slate-900 inline-flex items-center gap-1.5">
                {pass.status === 'Rejected' || pass.status === 'Expired' ? (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                )}
                {pass.status}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Department</p>
              <p className="font-medium text-slate-800">{pass.department}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Assigned Gate</p>
              <p className="font-medium text-slate-800">{pass.gateName}</p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500">
            {pass.validInfo}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Pass
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
