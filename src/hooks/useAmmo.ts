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
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    
    // If it's already loaded in another component, just use it.
    if (window.Ammo && typeof window.Ammo === 'object' && window.Ammo.btVector3) {
      setAmmo(window.Ammo);
      setIsLoaded(true);
      return;
    }
    // If it's a promise, it's already loading
    if (window.Ammo && typeof window.Ammo.then === 'function') {
        window.Ammo.then((ammoInstance: any) => {
            if (isMounted) {
                window.Ammo = ammoInstance; // Store the resolved instance globally
                setAmmo(ammoInstance);
                setIsLoaded(true);
            }
        }).catch((e: any) => {
            if(isMounted) setError(e);
        });
        return;
    }


    const script = document.createElement('script');
    script.src = '/ammo/ammo.wasm.js';
    script.async = true;
    
    const handleLoad = () => {
      // window.Ammo is a factory function which returns a promise
      if (typeof window.Ammo === 'function') {
        // Store the promise globally so other hooks don't re-trigger the download
        const ammoPromise = window.Ammo();
        window.Ammo = ammoPromise; 

        ammoPromise.then((ammoInstance: any) => {
          if (isMounted) {
            window.Ammo = ammoInstance; // Replace promise with the instance
            setAmmo(ammoInstance);
            setIsLoaded(true);
          }
        }).catch((e: any) => {
          console.error("Error initializing Ammo.js WASM module:", e);
          if (isMounted) setError(e);
        });
      } else {
          const err = new Error("Ammo.js script loaded but 'Ammo' function not found on window.");
          console.error(err);
          if (isMounted) setError(err);
      }
    };
    
    const handleError = (e: Event | string) => {
      const errorMsg = "Failed to load Ammo.js script. Check /public/ammo/ directory and ensure ammo.wasm.wasm is present.";
      console.error(errorMsg, e);
      if (isMounted) setError(new Error(errorMsg));
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    document.body.appendChild(script);

    return () => {
      isMounted = false;
      // We don't remove the script or the global Ammo object, 
      // as it's a shared resource that might be used by other components.
    };
  }, []);

  return { ammo, error, isLoaded };
}
