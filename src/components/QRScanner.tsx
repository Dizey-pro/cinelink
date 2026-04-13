import React, { useEffect, useRef } from 'react';
import { Html5QrcodeScanner } from 'html5-qrcode';

export const QRScanner = ({ onScan }: { onScan: (text: string) => void }) => {
  const scannerRef = useRef<Html5QrcodeScanner | null>(null);

  useEffect(() => {
    scannerRef.current = new Html5QrcodeScanner(
      "qr-reader",
      { fps: 10, qrbox: { width: 300, height: 300 } },
      /* verbose= */ false
    );
    
    scannerRef.current.render((decodedText) => {
      onScan(decodedText);
    }, (error) => {
      // ignore
    });

    return () => {
      scannerRef.current?.clear().catch(console.error);
    };
  }, [onScan]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-black rounded-3xl overflow-hidden">
      <div id="qr-reader" className="w-full h-full" />
    </div>
  );
};
