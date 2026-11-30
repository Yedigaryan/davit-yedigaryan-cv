'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { GA_ID, CLARITY_ID, getConsent, updateConsent } from '@/lib/analytics'

export default function Analytics() {
    const pathname = usePathname()

    useEffect(() => {
        const consent = getConsent()
        if (consent) updateConsent(consent === 'granted')
    }, [])

    useEffect(() => {
        if (!GA_ID || typeof window === 'undefined') return
        window.gtag?.('event', 'page_view', {
            page_path: pathname,
            page_location: window.location.href,
        })
    }, [pathname])

    if (!GA_ID && !CLARITY_ID) return null

    return (
        <>
            {GA_ID && (
                <>
                    <Script
                        id="ga-loader"
                        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
                        strategy="afterInteractive"
                    />
                    <Script id="ga-init" strategy="afterInteractive">
                        {`
                            window.dataLayer = window.dataLayer || [];
                            function gtag(){dataLayer.push(arguments);}
                            window.gtag = gtag;
                            gtag('consent', 'default', {
                                analytics_storage: 'denied',
                                ad_storage: 'denied',
                                ad_user_data: 'denied',
                                ad_personalization: 'denied',
                            });
                            gtag('js', new Date());
                            gtag('config', '${GA_ID}', { send_page_view: false });
                        `}
                    </Script>
                </>
            )}
        </>
    )
}
