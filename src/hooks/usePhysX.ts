
'use client';
import { useState, useEffect } from 'react';

declare global {
  interface Window {
    createPhysXModule: () => Promise<any>;
  }
}

export function usePhysX() {
  const [physx, setPhysx] = useState<any>(null);
  const [error, setError] = useState<any>(null);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    // Check if the PhysX script might exist
    fetch('/physx/physx-wasm.js', { method: 'HEAD' })
      .then(response => {
        if (response.ok && isMounted) {
          setIsAvailable(true);
          // If it exists, add the script tag to load it
          const script = document.createElement('script');
          script.src = '/physx/physx-wasm.js';
          script.async = true;

          script.onload = () => {
            if (window.createPhysXModule) {
              window.createPhysXModule().then(module => {
                if (isMounted) {
                    setPhysx(module);
                    setIsLoaded(true);
                }
              }).catch(e => {
                console.error("Error initializing PhysX module:", e);
                if (isMounted) setError(e);
              });
            } else {
              const err = new Error("PhysX script loaded but createPhysXModule not found.");
              console.error(err);
              if (isMounted) setError(err);
            }
          };

          script.onerror = (e) => {
            const errorMsg = "Failed to load PhysX script even though it was detected.";
            console.error(errorMsg, e);
            if (isMounted) setError(new Error(errorMsg));
          };

          document.body.appendChild(script);

          return () => {
            if (document.body.contains(script)) {
              document.body.removeChild(script);
            }
          };
        } else {
          // Script not found
          if (isMounted) setIsAvailable(false);
        }
      })
      .catch(() => {
        // Network error or other issue
        if (isMounted) setIsAvailable(false);
      });
      
      return () => {
        isMounted = false;
      }
  }, []);

  return { physx, error, isAvailable, isLoaded };
}
