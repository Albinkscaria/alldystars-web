/** @type {import('next').NextConfig} */

const isDev = process.env.NODE_ENV === 'development';

/* Content Security Policy — what the browser may load and where it may send
   data. Without nonces, as in Next's guide (node_modules/next/dist/docs/01-app/
   02-guides/content-security-policy.md): nonces would force every page to be
   rendered per request and give up static pages / CDN caching, and this site
   has no logins or stored user data. 'unsafe-inline' scripts are needed for
   Next's inline bootstrap and the theme script in <head>; everything else is
   locked to this site:
   - scripts, styles, fonts, images: only from this site (+ data:/blob: images)
   - connect-src: this site + EmailJS (the contact form sends from the browser)
   - no plugins, no <base> hijacking, forms post only here, no framing by
     other sites (clickjacking), http requests upgraded to https */
const csp = [
	"default-src 'self'",
	`script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob:",
	"font-src 'self' data:",
	"connect-src 'self' https://api.emailjs.com",
	"media-src 'self'",
	"object-src 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"frame-ancestors 'none'",
	"frame-src 'none'",
	"worker-src 'self' blob:",
	"manifest-src 'self'",
	...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
	{ key: 'Content-Security-Policy', value: csp },
	// older browsers that don't read frame-ancestors
	{ key: 'X-Frame-Options', value: 'DENY' },
	// never guess a file's type: a text upload can't be run as a script
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	// other sites see only our domain, not full page addresses
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	// the site uses none of these: turn them off so injected code can't either
	{ key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), browsing-topics=()' },
	// a page opened from ours can't reach back into this window
	{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
	// browsers keep to https for two years once they've seen the site
	...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

const nextConfig = {
	// don't advertise the framework/version in an X-Powered-By header
	poweredByHeader: false,
	async headers() {
		return [{ source: '/:path*', headers: securityHeaders }];
	},
	// Next.js blocks dev-server requests (JS chunks, HMR websocket) from any
	// origin other than localhost by default, to prevent DNS-rebinding
	// attacks. That's exactly what broke the site when opened from another
	// device on the LAN via this machine's network IP — chunks silently
	// 403'd and the HMR socket failed, so React never fully hydrated (the
	// preloader's pure-CSS text animation played out, but its JS-driven
	// percentage counter never started). Allow this machine's current LAN
	// IP explicitly so phones/other devices on the same network can load
	// the dev server. If the IP changes (e.g. DHCP reassigns it), add the
	// new one here too. (Development only; it has no effect in production.)
	allowedDevOrigins: ['192.168.1.69'],
};

module.exports = nextConfig;
