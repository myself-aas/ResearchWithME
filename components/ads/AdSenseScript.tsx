'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ADSENSE_SCRIPT_SRC, isAdSenseRoute } from '@/lib/adsense';

const ADSENSE_SCRIPT_ID = 'google-adsense-script';

/**
 * Loads Google AdSense Auto Ads (`adsbygoogle.js`) asynchronously on eligible
 * public content routes only, after hydration so initial HTML, LCP, and
 * framework chunk budgets are untouched, and `/assistant`, `/search`,
 * `/lab/genui`, and error pages never execute third-party ad code.
 */
export default function AdSenseScript() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || !isAdSenseRoute(pathname)) return;
    if (document.getElementById(ADSENSE_SCRIPT_ID)) return;
    if (document.querySelector(`script[src="${ADSENSE_SCRIPT_SRC}"]`)) return;

    const script = document.createElement('script');
    script.id = ADSENSE_SCRIPT_ID;
    script.async = true;
    script.src = ADSENSE_SCRIPT_SRC;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  }, [pathname]);

  return null;
}
