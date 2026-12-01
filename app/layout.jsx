import '@fontsource/open-sauce-sans/500.css';
import '@fontsource/open-sauce-sans/600.css';
import '@fontsource/open-sauce-sans/700.css';
import './globals.css';
import PageFlow from '@/components/PageFlow/PageFlow';
import LightsOut, { ThemeScript } from '@/components/LightsOut';
import { THEME_COLOR } from '@/components/LightsOut/themeConstants';
import '@/components/LightsOut/theme.css';
import StringLoader, { StringLoaderScript } from '@/components/StringLoader';
import { mono } from './fonts';

export const metadata = {
	title: 'alldystars — Design Beyond Aesthetics',
	description: 'We turn ideas into visually stunning designs. Brand identity, web design, graphic design, packaging, illustration, motion and creative consulting.',
};

// the browser UI colour; ThemeScript / the lamp switch it for dark mode
export const viewport = {
	themeColor: THEME_COLOR.light,
};

export default function RootLayout({ children }) {
	return (
		// data-theme is corrected before first paint by ThemeScript (saved choice,
		// else the system setting), hence suppressHydrationWarning
		<html lang="en" data-scroll-behavior="smooth" data-theme="light" suppressHydrationWarning>
			<head>
				<ThemeScript />
				{/* decides before first paint whether the loader plays (once per tab) */}
				<StringLoaderScript />
			</head>
			<body>
				{/* first-visit loader: first in <body>, so "Skip intro" is the first thing a keyboard reaches */}
				<StringLoader className={mono.variable} />
				{children}
				{/* scroll past the end of a page and the next one flows in */}
				<div className={mono.variable}>
					<PageFlow />
					{/* site-wide dark mode: the hanging lamp (phones: the header switch) */}
					<LightsOut />
				</div>
			</body>
		</html>
	);
}
