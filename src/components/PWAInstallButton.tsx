import React, { useState } from 'react';
import { MonitorDown, ExternalLink, X, CheckCircle2, Laptop, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Hide completely when already running inside an installed desktop/mobile PWA window
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition border cursor-pointer whitespace-nowrap ${
          isInstallable
            ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 border-amber-400 shadow-sm'
            : 'bg-slate-800/90 hover:bg-slate-700 text-amber-300 border-amber-500/40'
        }`}
        title={
          isInstallable
            ? 'ติดตั้งเว็บแอปนี้เป็นโปรแกรมลงบนคอมพิวเตอร์ (เปิดแยกหน้าต่าง มีไอคอนบน Desktop)'
            : 'ดูวิธีติดตั้งเว็บแอปลงบนคอมพิวเตอร์หรือมือถือ (PWA)'
        }
      >
        <MonitorDown className={`w-3.5 h-3.5 shrink-0 ${isInstallable ? 'text-slate-950' : 'text-amber-400'}`} />
        <span className="hidden sm:inline">
          {isInstallable ? 'ติดตั้งลงคอมฯ' : 'ติดตั้งเป็นแอป'}
        </span>
        <span className="sm:hidden">ติดตั้งแอป</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                  <MonitorDown className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-['Prompt']">
                    ติดตั้งเป็นแอปพลิเคชัน (PWA)
                  </h3>
                  <p className="text-xs text-slate-300">
                    เปิดใช้งานเป็นหน้าต่างโปรแกรมแยกบนคอมพิวเตอร์และมือถือ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="ปิด"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-700">
              {isInIframe && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 space-y-2">
                  <p className="font-bold text-amber-950">
                    กำลังเปิดอยู่ในหน้าต่างพรีวิว (ไม่สามารถกดติดตั้งจากในกรอบนี้ได้โดยตรง)
                  </p>
                  <p className="leading-relaxed">
                    กรุณาเปิดเว็บแอปนี้ในแท็บเบราว์เซอร์เต็มหน้าจอก่อน แล้วปุ่ม <strong>“ติดตั้งลงคอมฯ”</strong> หรือไอคอนติดตั้งบนแถบ URL จะพร้อมให้กดติดตั้งทันทีครับ
                  </p>
                  {currentUrl && (
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold px-3 py-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>เปิดหน้าเว็บเต็มจอในแท็บใหม่</span>
                    </a>
                  )}
                </div>
              )}

              {isIOS ? (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Smartphone className="w-4 h-4 text-amber-600" />
                    <span>วิธีติดตั้งบน iPhone / iPad (Safari)</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 leading-relaxed">
                    <li>แตะปุ่ม <strong>แชร์ (Share)</strong> ที่แถบเครื่องมือด้านล่างหรือด้านบนของ Safari</li>
                    <li>เลื่อนลงแล้วเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong></li>
                    <li>กด <strong>เพิ่ม (Add)</strong> เพื่อสร้างไอคอนแอป</li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Laptop className="w-4 h-4 text-amber-600" />
                      <span>สำหรับ Windows / macOS (Chrome หรือ Microsoft Edge)</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 leading-relaxed">
                      <li>เปิดเว็บแอปนี้ในหน้าต่างเบราว์เซอร์ปกติ (Chrome หรือ Edge)</li>
                      <li>คลิกไอคอน <strong>ติดตั้งแอป</strong> ที่มุมขวาของแถบที่อยู่ (Address Bar) หรือคลิกเมนู <strong>⋮</strong> ด้านบนขวา</li>
                      <li>เลือก <strong>บันทึกและแชร์ / แอป</strong> &gt; <strong>ติดตั้งแอป (Install app)</strong></li>
                    </ol>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
                    <strong>สำหรับ macOS (Safari):</strong> เปิดเมนูด้านบน <strong>File</strong> &gt; <strong>Add to Dock...</strong>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  เมื่อติดตั้งแล้ว แอปจะมีไอคอนบน Desktop / Start Menu เปิดใช้งานแยกหน้าต่างเหมือนโปรแกรมทั่วไป และซิงค์ข้อมูลกับฐานข้อมูลกลางอัตโนมัติ
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
