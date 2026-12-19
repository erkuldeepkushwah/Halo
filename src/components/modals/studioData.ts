export type StudioFormat = 'SERIES' | 'FILM' | 'SHOW';

export interface StudioEpisode {
  number: number;
  title: string;
  duration: string;
  summary: string;
}

export interface StudioTitle {
  id: string;
  title: string;
  displayStyle: 'script' | 'serif' | 'bold-condensed' | 'noir-tilt' | 'flame' | 'comedy' | 'minimal';
  format: StudioFormat;
  matchPercent: number;
  year: number;
  rating: string;
  durationLabel: string;
  quality: string;
  recentlyAdded?: boolean;
  top10?: boolean;
  newEpisode?: boolean;
  image?: string;
  heroImage?: string;
  posterGradient: string;
  posterAccent: string;
  languages: string[];
  defaultLanguage: string;
  genres: string[];
  synopsis: string;
  cast: string[];
  tagline: string;
  episodes: StudioEpisode[];
}

export const STUDIO_TITLES: Record<string, StudioTitle> = {
  'o-saathi-re': {
    id: 'o-saathi-re',
    title: 'O Saathi Re',
    displayStyle: 'script',
    format: 'SERIES',
    matchPercent: 68,
    year: 2026,
    rating: 'U/A 16+',
    durationLabel: '1 Seasons',
    quality: 'HD',
    recentlyAdded: true,
    top10: true,
    image: '/src/assets/images/studio_saathi_hero_1797662902974.jpg',
    heroImage: '/src/assets/images/studio_saathi_hero_1797662902974.jpg',
    posterGradient: 'from-[#3a2016] via-[#1c0f0a] to-[#080504]',
    posterAccent: '#e59f58',
    languages: ['English', 'Spanish', 'Hindi', 'Polish', 'Portuguese', 'Tamil'],
    defaultLanguage: 'English',
    genres: ['Romantic', 'Drama', 'Emotional'],
    synopsis:
      'In the quiet glow of late-night Mumbai apartments, two strangers entangled by unspoken memories discover how fragile love becomes when old promises resurface.',
    cast: ['Aditi Rao', 'Avinash Tiwary', 'Arjun Rampal'],
    tagline: 'Every goodbye leaves an echo.',
    episodes: [
      {
        number: 1,
        title: 'Episode 1 · Late Rain',
        duration: '46m',
        summary: 'A chance reunion after seven years forces Meera to revisit the letter she never sent.',
      },
      {
        number: 2,
        title: 'Episode 2 · Two Windows',
        duration: '42m',
        summary: 'Across a narrow lane in Bandra, old habits clash with a new life built on silence.',
      },
      {
        number: 3,
        title: 'Episode 3 · Half-Truths',
        duration: '48m',
        summary: 'A midnight phone call reveals why the past refused to stay buried.',
      },
      {
        number: 4,
        title: 'Episode 4 · Stay Until Dawn',
        duration: '51m',
        summary: 'Before the morning train departs, both must choose honesty over comfort.',
      },
    ],
  },
  'jonbenet-ramsey': {
    id: 'jonbenet-ramsey',
    title: 'The Murder of JonBenét Ramsey',
    displayStyle: 'serif',
    format: 'SERIES',
    matchPercent: 94,
    year: 2026,
    rating: 'A',
    durationLabel: '1 Season',
    quality: 'HD',
    recentlyAdded: true,
    top10: true,
    image: '/src/assets/images/studio_jonbenet_1797662903609.jpg',
    heroImage: '/src/assets/images/studio_jonbenet_1797662903609.jpg',
    posterGradient: 'from-[#22303c] via-[#131b22] to-[#080b0f]',
    posterAccent: '#9cc2de',
    languages: ['English', 'Hindi', 'Spanish', 'French'],
    defaultLanguage: 'English',
    genres: ['Docuseries', 'True Crime', 'Mystery'],
    synopsis:
      'Archive tapes, courtroom files, and investigator accounts re-examine one of the most closely followed cold cases of the 1990s.',
    cast: ['Detective Files', 'Forensic Archive'],
    tagline: 'Thirty years of unanswered questions.',
    episodes: [
      {
        number: 1,
        title: 'Episode 1 · December Morning',
        duration: '54m',
        summary: 'Inside the chaotic first twelve hours that reshaped the investigation forever.',
      },
      {
        number: 2,
        title: 'Episode 2 · Trial by Headlines',
        duration: '49m',
        summary: 'How tabloid frenzy complicated forensic analysis and public memory.',
      },
      {
        number: 3,
        title: 'Episode 3 · Cold Evidence',
        duration: '58m',
        summary: 'Modern DNA methods revisit samples sealed away for decades.',
      },
    ],
  },
  'unaccustomed-earth': {
    id: 'unaccustomed-earth',
    title: 'Unaccustomed Earth',
    displayStyle: 'serif',
    format: 'SERIES',
    matchPercent: 87,
    year: 2026,
    rating: 'U/A 16+',
    durationLabel: '1 Season',
    quality: 'HD',
    recentlyAdded: true,
    top10: true,
    posterGradient: 'from-[#3f4b2d] via-[#1f2616] to-[#090d07]',
    posterAccent: '#d6e3a8',
    languages: ['English', 'Hindi', 'Bengali', 'Spanish'],
    defaultLanguage: 'English',
    genres: ['Drama', 'Family', 'Literary'],
    synopsis:
      'Across generations in New England and Kolkata, an immigrant family navigates ambition, quiet grief, and the pull of home.',
    cast: ['Freida Pinto', 'Dev Patel', 'Konkona Sen'],
    tagline: 'Roots run deeper than distance.',
    episodes: [
      {
        number: 1,
        title: 'Episode 1 · First Soil',
        duration: '52m',
        summary: 'An unexpected visit brings unspoken family histories back to the dinner table.',
      },
      {
        number: 2,
        title: 'Episode 2 · Letters from Home',
        duration: '47m',
        summary: 'A hidden box of photographs uncovers a parallel life lived decades earlier.',
      },
    ],
  },
  prahaar: {
    id: 'prahaar',
    title: 'PRAHAAR',
    displayStyle: 'bold-condensed',
    format: 'FILM',
    matchPercent: 92,
    year: 2026,
    rating: 'U/A 16+',
    durationLabel: '2h 28m',
    quality: 'HD',
    recentlyAdded: true,
    image: '/src/assets/images/studio_prahaar_1797662905261.jpg',
    heroImage: '/src/assets/images/studio_prahaar_1797662905261.jpg',
    posterGradient: 'from-[#2f2923] via-[#181411] to-[#090807]',
    posterAccent: '#e2c992',
    languages: ['Hindi', 'English', 'Marathi', 'Tamil'],
    defaultLanguage: 'Hindi',
    genres: ['Courtroom', 'Thriller', 'Hindi'],
    synopsis:
      'Based on landmark trials, a fearless public prosecutor risks his career and family to dismantle an untouchable syndicate inside the courtroom.',
    cast: ['Manoj Bajpayee', 'Shefali Shah', 'Jaideep Ahlawat'],
    tagline: 'The untold courtroom battle.',
    episodes: [
      {
        number: 1,
        title: 'Full Feature Film',
        duration: '2h 28m',
        summary: 'Watch the complete courtroom drama in HD with multi-language audio.',
      },
    ],
  },
  'chor-nikal-2': {
    id: 'chor-nikal-2',
    title: 'Chor Nikal Ke Bhaga 2',
    displayStyle: 'noir-tilt',
    format: 'FILM',
    matchPercent: 91,
    year: 2026,
    rating: 'U/A 16+',
    durationLabel: '2h 06m',
    quality: 'HD',
    recentlyAdded: true,
    posterGradient: 'from-[#6b141a] via-[#34090c] to-[#0d0304]',
    posterAccent: '#ff4e50',
    languages: ['Hindi', 'English', 'Tamil', 'Telugu'],
    defaultLanguage: 'Hindi',
    genres: ['Heist', 'Action', 'Thriller'],
    synopsis:
      'A high-altitude diamond heist turns into a double-cross thriller when the mastermind discovers an undercover passenger already knows the vault code.',
    cast: ['Sunny Kaushal', 'Yami Gautam', 'Sharad Kelkar'],
    tagline: 'Double the heist. Half the trust.',
    episodes: [
      {
        number: 1,
        title: 'Full Feature Film',
        duration: '2h 06m',
        summary: 'Stream the sequel with Director’s commentary and Dolby surround audio.',
      },
    ],
  },
  drishyam: {
    id: 'drishyam',
    title: 'DRISHYAM: THE CONCLUSION',
    displayStyle: 'bold-condensed',
    format: 'FILM',
    matchPercent: 96,
    year: 2026,
    rating: 'U/A 16+',
    durationLabel: '2h 35m',
    quality: 'HD',
    recentlyAdded: true,
    image: '/src/assets/images/studio_drishyam_1797662905407.jpg',
    heroImage: '/src/assets/images/studio_drishyam_1797662905407.jpg',
    posterGradient: 'from-[#103847] via-[#091f28] to-[#040a0e]',
    posterAccent: '#6bd3f0',
    languages: ['Hindi', 'Malayalam', 'Tamil', 'Telugu', 'English'],
    defaultLanguage: 'Hindi',
    genres: ['Mystery', 'Suspense', 'Crime'],
    synopsis:
      'Seven years after the case went cold, a relentless new investigator uncovers one final contradiction that puts the entire Salgaonkar family on edge.',
    cast: ['Ajay Devgn', 'Tabu', 'Akshaye Khanna'],
    tagline: 'Every secret ends in the storm.',
    episodes: [
      {
        number: 1,
        title: 'Full Feature Film',
        duration: '2h 35m',
        summary: 'The final chapter of the acclaimed suspense trilogy.',
      },
    ],
  },
  'udte-teer': {
    id: 'udte-teer',
    title: 'UDTE TEER',
    displayStyle: 'bold-condensed',
    format: 'FILM',
    matchPercent: 83,
    year: 2026,
    rating: 'U/A 13+',
    durationLabel: '1h 58m',
    quality: 'HD',
    recentlyAdded: true,
    posterGradient: 'from-[#4d3c09] via-[#211904] to-[#0a0802]',
    posterAccent: '#f5c518',
    languages: ['Hindi', 'Punjabi', 'English'],
    defaultLanguage: 'Hindi',
    genres: ['Comedy', 'Action', 'Hindi'],
    synopsis:
      'When two chaotic wedding photographers accidentally swap bags with a smuggling gang, a sleepy town turns into a non-stop midnight chase.',
    cast: ['Ayushmann Khurrana', 'Aparshakti Khurana'],
    tagline: 'Aim badly. Run fast.',
    episodes: [
      {
        number: 1,
        title: 'Full Feature Film',
        duration: '1h 58m',
        summary: 'Fast-paced comedy caper filmed across Old Delhi.',
      },
    ],
  },
  proxies: {
    id: 'proxies',
    title: 'PROXIES',
    displayStyle: 'minimal',
    format: 'SERIES',
    matchPercent: 89,
    year: 2026,
    rating: 'A',
    durationLabel: '1 Season',
    quality: 'HD',
    recentlyAdded: true,
    posterGradient: 'from-[#463620] via-[#1c150c] to-[#090705]',
    posterAccent: '#e8d4ad',
    languages: ['English', 'Hindi', 'Korean', 'Spanish'],
    defaultLanguage: 'English',
    genres: ['Sci-Fi', 'Thriller', 'Mystery'],
    synopsis:
      'In a near-future megacity where identities can be rented for 24 hours, a covert analyst realizes the decoy she hired has started living her real life.',
    cast: ['Triptii Dimri', 'Sobhita Dhulipala', 'Vijay Varma'],
    tagline: 'Trust no reflection.',
    episodes: [
      {
        number: 1,
        title: 'Episode 1 · Mirror Login',
        duration: '44m',
        summary: 'A routine proxy handoff triggers an irreversible biometric lockout.',
      },
      {
        number: 2,
        title: 'Episode 2 · Borrowed Pulse',
        duration: '47m',
        summary: 'Tracking the duplicate across neon transit tunnels leads back to headquarters.',
      },
    ],
  },
  'kapil-show': {
    id: 'kapil-show',
    title: 'The Great Indian Kapil Show',
    displayStyle: 'comedy',
    format: 'SHOW',
    matchPercent: 88,
    year: 2026,
    rating: 'U/A 13+',
    durationLabel: '3 Seasons',
    quality: 'HD',
    newEpisode: true,
    posterGradient: 'from-[#18598a] via-[#142c57] to-[#2c0e3d]',
    posterAccent: '#ff4f9a',
    languages: ['Hindi', 'Punjabi', 'English'],
    defaultLanguage: 'Hindi',
    genres: ['Comedy', 'Talk Show', 'Variety'],
    synopsis:
      'Celebrity guests, rapid-fire banter, musical chaos, and signature sketches light up the weekend stage every Saturday night.',
    cast: ['Kapil Sharma', 'Sunil Grover', 'Archana Puran Singh'],
    tagline: 'New episode streaming now.',
    episodes: [
      {
        number: 1,
        title: 'Ep 1 · Cricket Champions Night',
        duration: '55m',
        summary: 'World-cup legends spill hilarious dressing-room stories on the couch.',
      },
      {
        number: 2,
        title: 'Ep 2 · Bollywood Blockbuster Cast',
        duration: '52m',
        summary: 'Unfiltered backstage madness and improvisational comedy games.',
      },
    ],
  },
  akka: {
    id: 'akka',
    title: 'AKKA',
    displayStyle: 'flame',
    format: 'SERIES',
    matchPercent: 95,
    year: 2026,
    rating: 'A',
    durationLabel: '1 Season',
    quality: 'HD',
    recentlyAdded: true,
    top10: true,
    image: '/src/assets/images/studio_akka_1797662905625.jpg',
    heroImage: '/src/assets/images/studio_akka_1797662905625.jpg',
    posterGradient: 'from-[#8a3108] via-[#3c1104] to-[#0a0402]',
    posterAccent: '#ff943d',
    languages: ['Hindi', 'Tamil', 'Telugu', 'Kannada', 'English'],
    defaultLanguage: 'Hindi',
    genres: ['Action', 'Crime', 'Drama'],
    synopsis:
      'In a coastal town ruled by fire and fear, a fierce matriarch rises from the ashes to defend her sisterhood and rewrite the city’s law.',
    cast: ['Keerthy Suresh', 'Radhika Apte', 'Tanvi Azmi'],
    tagline: 'Built from smoke and fury.',
    episodes: [
      {
        number: 1,
        title: 'Episode 1 · Ashes of Pernuru',
        duration: '56m',
        summary: 'One burning warehouse ignites a decade-long rivalry across the harbor.',
      },
      {
        number: 2,
        title: 'Episode 2 · Iron Sister',
        duration: '49m',
        summary: 'Akka takes control of the night dock as enemies close in from the north.',
      },
      {
        number: 3,
        title: 'Episode 3 · Ember & Salt',
        duration: '53m',
        summary: 'A betrayal inside the mansion forces an explosive final confrontation.',
      },
    ],
  },
};

export interface StudioRow {
  id: string;
  heading: string;
  ranked?: boolean;
  items: string[];
}

export const STUDIO_ROWS: StudioRow[] = [
  {
    id: 'only-on-netflix',
    heading: 'Only on Netflix',
    items: ['o-saathi-re', 'jonbenet-ramsey', 'unaccustomed-earth', 'akka', 'proxies'],
  },
  {
    id: 'hindi-movies',
    heading: 'Hindi Movies & TV',
    items: ['prahaar', 'chor-nikal-2', 'drishyam', 'udte-teer', 'o-saathi-re'],
  },
  {
    id: 'new-on-netflix',
    heading: 'New on Netflix',
    items: ['chor-nikal-2', 'prahaar', 'proxies', 'kapil-show', 'akka'],
  },
  {
    id: 'top-10',
    heading: 'Top 10 Series in Netflix Today',
    ranked: true,
    items: ['o-saathi-re', 'akka', 'kapil-show', 'jonbenet-ramsey', 'prahaar', 'drishyam'],
  },
];
