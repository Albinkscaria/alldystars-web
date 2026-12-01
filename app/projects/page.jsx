import Header from '@/components/Header/Header';
import Footer from '@/components/Footer/Footer';
import WorkTabs from '@/components/WorkTabs';
import { mono } from '../fonts';
import './Projects.css';

export const metadata = {
	title: 'Work — alldystars',
	description: 'Selected websites and brand work by alldystars.',
};

/* "Every project, an open tab": the Work page as a browser window (desktop),
   or side-by-side browser cards (phones). Edit components/WorkTabs/projects.js.
   The section holds the page's <h1>. Case studies are still built from
   components/ProjectsArchive/projects.js (their covers). */
export default function ProjectsPage() {
	return (
		<div className="projects-page">
			<Header active="Work" />
			<WorkTabs className={mono.variable} />
			<Footer />
		</div>
	);
}
