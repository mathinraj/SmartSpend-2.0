import type { ImageSourcePropType } from 'react-native';

export const CONTRIBUTE_URL = 'https://mathinraj.is-a.dev/contribute/';

export interface Project {
  name: string;
  description: string;
  url: string;
  icon: ImageSourcePropType | null;
  emoji?: string;
  /** Tint behind an emoji icon. */
  tint?: string;
  current?: boolean;
}

/** Other apps from SpendTrak's maker, listed on the More apps screen. */
export const PROJECTS: Project[] = [
  {
    name: 'SpendTrak',
    description: 'Privacy-first expense tracker that syncs with Google Drive',
    url: 'https://spendtrak.vercel.app',
    icon: require('@/assets/images/app-icon-small.png'),
    current: true,
  },
  {
    name: 'TouchLock',
    description: 'Lock your browser with Touch ID, Windows Hello or a PIN',
    url: 'https://touchlock.vercel.app',
    icon: require('@/assets/images/projects/touchlock.png'),
  },
  {
    name: 'RepoLens',
    description: 'AI answers for any GitHub repo, pull request or file, right on the page',
    url: 'https://repolensio.vercel.app',
    icon: require('@/assets/images/projects/repolens.png'),
  },
  {
    name: 'Bing it',
    description: 'Smart auto-searcher with human-like typing',
    url: 'https://bingit.vercel.app',
    icon: require('@/assets/images/projects/bingit.png'),
  },
  {
    name: 'AutoPrompt for Copilot',
    description: 'Batch prompts for Copilot, with 5,700+ built in',
    url: 'https://auto-prompt-for-copilot.vercel.app',
    icon: require('@/assets/images/projects/autoprompt.png'),
  },
  {
    name: 'Undrive',
    description: 'Private files hidden inside your Google Drive',
    url: 'https://undrive-app.vercel.app',
    icon: null,
    emoji: '🗂️',
    tint: '#3B82F6',
  },
  {
    name: 'AIArena',
    description: 'Compare answers from multiple AI models side by side',
    url: 'https://github.com/mathinraj/tri-llm',
    icon: null,
    emoji: '🤖',
    tint: '#A855F7',
  },
];
