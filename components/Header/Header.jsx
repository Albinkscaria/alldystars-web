'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import LightSwitch from '@/components/LightsOut/LightSwitch';

export default function Header({ active }) {
	const [scrolled, setScrolled] = useState(false);
	const headerRef = useRef(null);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 10);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	}, []);

	// publish the header's real height (it differs on phones, where the pills
	// sit under the logo) so pages can clear it with var(--header-h)
	useEffect(() => {
		const el = headerRef.current;
		if (!el) return undefined;
		const set = () => {
			// on a page change the old header is removed before this effect is
			// cleaned up, and its observer fires once more measuring 0px: ignore
			// that, or everything hung from the header (the lamp) jumps to the top
			if (!el.isConnected) return;
			const h = Math.ceil(el.getBoundingClientRect().height);
			if (h > 0) document.documentElement.style.setProperty('--header-h', `${h}px`);
		};
		set();
		if (typeof ResizeObserver === 'undefined') return undefined;
		const ro = new ResizeObserver(set);
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	const links = [
		{ href: '/', label: 'Home' },
		{ href: '/projects', label: 'Work' },
		{ href: '/services', label: 'Services' },
		{ href: '/about', label: 'About' },
		{ href: '/contact', label: 'Contact' },
	];

	return (
		<>
			<header ref={headerRef} className={`site-header${scrolled ? ' scrolled' : ''}`}>
				<Link href="/" className="logo">
					{/* data-site-logo: where the loader's logo lands */}
					<img src="/brand/logo.png" alt="alldystars" data-site-logo="" />
				</Link>
				{/* phones: the light switch (the lamp hangs on larger screens) */}
				<LightSwitch />
				<nav className="links" aria-label="Main">
					{links.map(l => (
						<Link key={l.href} href={l.href} className={active === l.label ? 'active' : ''}>
							{l.label}
						</Link>
					))}
				</nav>
			</header>
		</>
	);
}
