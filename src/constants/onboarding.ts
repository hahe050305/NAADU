// constants/onboarding.ts
// Controls the entire onboarding + login flow.
// Set SHOW_ONBOARDING to false to skip during development.

export const ONBOARDING_STEPS = [
  {
    id: 'hook',
    headline: 'NAADU',
    tamil: 'நாடு',
    sub: 'Your city has hidden energy.\nWalk to real places. Collect it.\nOwn Madurai.',
    cta: 'Begin',
  },
  {
    id: 'rule',
    label: 'How it works',
    headline: 'Three steps.\nOne city.',
    steps: [
      {
        num: '1',
        icon: '🚶',
        title: 'Go outside',
        desc: 'Walk to any real Madurai landmark — Sundharam Park, Meenakshi Temple, Teppakulam.',
      },
      {
        num: '2',
        icon: '💎',
        title: 'Collect the Aura',
        desc: 'Each zone has a unique Aura. You can only collect it by physically being there.',
      },
      {
        num: '3',
        icon: '🏆',
        title: 'Dominate the board',
        desc: 'More Auras = more city owned. Compete with every walker in Madurai.',
      },
    ],
  },
  {
    id: 'firstzone',
    label: 'Your first zone',
    headline: 'Sundharam Park\nis calling.',
    sub: 'Your first Aura is waiting.\nWalk there to collect it.',
  },
];
