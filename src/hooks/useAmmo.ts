'use client';
import { useState, useEffect } from 'react';

declare global {
  interface Window {
    Ammo: any;
  }
}

export function useAmmo() {
  const [ammo, setAmmo] = useState<any>(null);
  const [error, setError] = useState<any>(null);

  useEffect(() => {
    if (window.Ammo) {
      if (typeof window.Ammo === 'function') {
         window.Ammo().then(setAmmo);
      } else {
        setAmmo(window.Ammo);
      }
      return;
    }

    const script = document.createElement('script');
    script.src = '/ammo/ammo.wasm.js';
    script.async = true;
    
    const handleLoad = () => {
      if (typeof window.Ammo === 'function') {
        window.Ammo().then((ammoInstance: any) => {
          setAmmo(ammoInstance);
        }).catch((e: any) => {
          console.error("Error initializing Ammo.js WASM module:", e);
          setError(e);
        });
      } else {
          const err = new Error("Ammo.js script loaded but 'Ammo' function not found on window.");
          console.error(err);
          setError(err);
      }
    };
    
    const handleError = (e: Event | string) => {
      const errorMsg = "Failed to load Ammo.js script. Check /public/ammo/ directory and ensure ammo.wasm.wasm is present.";
      console.error(errorMsg, e);
      setError(new Error(errorMsg));
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    document.body.appendChild(script);

    return () => {
      script.removeEventListener('load', handleLoad);
      script.removeEventListener('error', handleError);
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, []);

  return { ammo, error };
}
