'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Keyboard, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';

type BarcodeDetectorLike = {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
};

export function QrCheckInScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [error, setError] = useState('');

  function stopCamera() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }

  function openCode(value: string) {
    try {
      const url = new URL(value.trim(), window.location.origin);
      if (
        url.origin !== window.location.origin ||
        url.pathname !== '/owner/check-in' ||
        !url.searchParams.get('id') ||
        !url.searchParams.get('token')
      )
        throw new Error('This is not a valid BoholPlay booking QR code.');
      stopCamera();
      window.location.assign(`${url.pathname}${url.search}`);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Unable to read this code.',
      );
    }
  }

  async function startCamera() {
    setError('');
    const Detector = (
      window as typeof window & {
        BarcodeDetector?: new (options: {
          formats: string[];
        }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;
    if (!Detector) {
      setError(
        'QR scanning is not supported by this browser. Use Chrome on Android or paste the booking QR link below.',
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      if (!videoRef.current) return;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setScanning(true);
      const detector = new Detector({ formats: ['qr_code'] });
      timerRef.current = window.setInterval(async () => {
        if (!videoRef.current) return;
        const codes = await detector.detect(videoRef.current).catch(() => []);
        if (codes[0]?.rawValue) openCode(codes[0].rawValue);
      }, 450);
    } catch {
      setError(
        'Camera access was not allowed. Enable camera permission or use manual entry below.',
      );
      stopCamera();
    }
  }

  useEffect(() => () => stopCamera(), []);

  return (
    <main className="scanner-shell">
      <section className="scanner-card">
        <a className="wordmark" href="/owner">
          Bohol<span>Play</span>
        </a>
        <div>
          <p className="eyebrow">Owner check-in</p>
          <h1>Scan customer QR</h1>
          <p className="lede">
            Point the owner’s phone camera at the QR shown in the customer’s My
            Bookings page.
          </p>
        </div>
        <div className={`scanner-view ${scanning ? 'active' : ''}`}>
          <video ref={videoRef} playsInline muted />
          <div className="scanner-frame">
            <ScanLine />
          </div>
          {!scanning && (
            <div className="scanner-placeholder">
              <Camera />
              <span>Camera is off</span>
            </div>
          )}
        </div>
        {error && <p className="scanner-error">{error}</p>}
        <div className="scanner-actions">
          {scanning ? (
            <Button variant="outline" onClick={stopCamera}>
              Stop camera
            </Button>
          ) : (
            <Button onClick={startCamera}>
              <Camera /> Open camera scanner
            </Button>
          )}
          <a href="/owner">Back to dashboard</a>
        </div>
        <div className="scanner-manual">
          <div>
            <Keyboard />
            <span>
              <strong>Manual fallback</strong>
              Paste the booking QR link if the camera cannot scan it.
            </span>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              openCode(manualCode);
            }}
          >
            <input
              aria-label="Booking QR link"
              placeholder="Paste booking QR link"
              value={manualCode}
              onChange={(event) => setManualCode(event.target.value)}
            />
            <Button type="submit" disabled={!manualCode.trim()}>
              Verify booking
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}
