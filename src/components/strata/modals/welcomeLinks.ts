import { APP_VERSION } from '../../../constants/version';

// Where the welcome's second page goes, whichever interface shows it (WelcomeAbout.tsx, newui/home/More.tsx).

export const GRAINTOUCH_URL = 'https://apps.apple.com/pa/app/graintouch/id6740813845';
export const DUMAKER_URL = 'https://www.instagram.com/dumaker/';
export const SOUND_CREDITS = [
	{ name: 'Juniorsoundays', url: 'https://pixabay.com/es/users/juniorsoundays-19205462/' },
	{ name: 'freesound_community', url: 'https://pixabay.com/es/users/freesound_community-46691455/' },
	{ name: 'Photoqueiros', url: 'https://pixabay.com/es/users/photoqueiros-44078343/' },
];

export function writeAboutBug(t: (key: string, params?: Record<string, string>) => string): void {
	const addr = ['dumaker', 'gmail.com'].join('@');
	const subject = encodeURIComponent(t('modal.welcome.bugReport.subject', { version: APP_VERSION }));
	const body = encodeURIComponent(t('modal.welcome.bugReport.body'));
	window.open('mailto:' + addr + '?subject=' + subject + '&body=' + body, '_blank');
}
