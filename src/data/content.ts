// All site content lives here. Edit this file to update the portfolio.

export const profile = {
  name: 'Shreyas Venadan',
  role: 'Software Engineer',
  tagline:
    'I\'m a Software engineer in Melbourne. I co-founded SeaLens, which uses machine learning to find, track and count fish in underwater reef footage.',
  about: [
    "I'm a software engineering student at RMIT in Melbourne, graduating in 2026. I was selected for the inaugural Apple Developer Academy @ BINUS cohort in Bali (top 3% of applicants globally), where I designed, built and shipped apps across iOS, watchOS and macOS in cross-cultural teams.",
    "There I co-founded SeaLens, a macOS and web app that helps marine scientists monitor reef biodiversity by detecting, tracking and classifying fish in underwater video with machine learning. SeaLens won 1st place at the EU Conexus Innovation Contest 2025 and was selected for Apple's Developer Institute for Entrepreneurship.",
    'Outside of code I do photography and videography, and have played competitive football for 14+ years.',
  ],
  skills: {
    Languages: ['Swift', 'TypeScript', 'JavaScript', 'Python', 'Java', 'C++', 'PHP', 'SQL'],
    'Frameworks & Platforms': [
      'SwiftUI',
      'SwiftData',
      'React',
      'Next.js',
      'Vite',
      'Express',
      'Tailwind CSS',
      'Supabase',
      'Tuist',
      'AWS',
      'PostgreSQL',
      'MySQL',
    ],
    'Machine Learning': ['Regression', 'Classification', 'Neural networks', 'Transfer learning', 'Feature engineering', 'LLM APIs'],
    Tools: ['Xcode', 'Git', 'GitHub', 'Figma', 'Claude Code', 'Agile/Scrum', 'Unit testing'],
  } as Record<string, string[]>,
  // Export your résumé as PDF to public/resume.pdf, then set this to
  // `${import.meta.env.BASE_URL}resume.pdf` to show the Résumé button.
  resumeUrl: '',
}

export const links = {
  github: 'https://github.com/shreyasvenadan',
  linkedin: 'https://www.linkedin.com/in/shreyasvenadan/',
  youtube: 'https://www.youtube.com/@shreyasvenadan',
  email: 'shreyasvenadan@gmail.com',
  resume: `${import.meta.env.BASE_URL}shreyas-venadan-resume.pdf`,
}

export type Project = {
  title: string
  description: string
  tech: string[]
  repo?: string
  demo?: string
  // Where to download it, e.g. the Mac App Store.
  app?: string
  // Its icon, in public/.
  logo?: string
  // Shown at the top of the Experience section instead of under Work.
  inExperience?: boolean
  // For those: the role, when and where, shown as on the other Experience entries.
  role?: string
  period?: string
  location?: string
  // The longer story, on the project's own page (a "More about" link).
  // newColumn: on a wide screen, start the second column with it.
  details?: { heading: string; body?: string; points?: string[]; links?: { label: string; href: string }[]; newColumn?: boolean }[]
}

export const projects: Project[] = [
  {
    title: 'SeaLens',
    inExperience: true,
    role: 'Co-Founder, Tech and Marketing Lead',
    period: '2025 — Present',
    description:
      'macOS and web app that uses machine learning to identify, track and count fish populations in underwater reef video.',
    tech: ['SwiftUI', 'SwiftData', 'Tuist', 'React', 'TypeScript', 'Vite', 'Supabase', 'YOLOv12', 'SwiftFormer', 'CPEA'],
    demo: 'https://sealens.app',
    app: 'https://apps.apple.com/au/app/sealens/id6755988477?mt=12',
    logo: `${import.meta.env.BASE_URL}sealens-logo.svg`,
    details: [
      {
        heading: 'The problem',
        body: 'Coral reefs support over 25% of marine life, yet more than half are already gone, and up to 90% could disappear by 2050. Fish populations are one of the clearest signals of how a reef, or a restoration project, is doing. But scientists count those fish by hand, from dives and hours of underwater video. It takes hundreds of hours, it varies from person to person, and it doesn\'t scale across reefs, so the data often arrives after the decisions it was meant to inform.',
      },
      {
        heading: 'What SeaLens does',
        body: 'Upload underwater footage, from cameras, drones or dives, and SeaLens detects, identifies and counts the fish in it, sorted into families with a count for each. It turns weeks of manual review into minutes.',
        points: [
          'Detects and identifies 100+ fish species commonly found on reefs.',
          'Scientists stay in control: they review each result, confirm or correct it, and the validated data makes the model more accurate for their ecosystem over time.',
          'Charts how each fish family\'s population changes across observations, so teams can track reef health and restoration impact.',
          'Exports structured data for research, reporting, publication and policy decisions.',
        ],
      },
      {
        heading: 'How it works',
        body: 'Each video goes through a machine-learning pipeline of three models, then back to the scientist for review.',
        points: [
          'Detection: YOLOv12 scans every frame to find each individual fish.',
          'Tracking: CPEA re-identifies the same fish from frame to frame, so no fish is counted twice.',
          'Classification: SwiftFormer works out the family of each fish it finds.',
          'Review: the scientist confirms, corrects or flags each result, and those corrections feed the next version of the model.',
          'Large videos upload resumably (TUSKit), so a dropped connection on a field trip doesn\'t mean starting over.',
        ],
      },
      {
        heading: 'Where it started',
        body: 'SeaLens began as a challenge at the Apple Developer Academy @ BINUS in Bali, working with Living Seas on coral reef restoration in Padangbai. We snorkelled the restoration sites and interviewed researchers and the local community, and found that monitoring fish was the slowest part of their work. Our first version was an iOS app that detected fish in underwater video and classified them by family. I built the SwiftUI interface and helped integrate the ML pipeline, and we presented it to Indonesia\'s Minister of Industry.',
      },
      {
        heading: 'Rebuilt for the Mac',
        body: 'For the Academy\'s final challenge our team got back together for another go at SeaLens. Feedback from researchers was clear: they work through large volumes of footage at a desk, and a phone-first app didn\'t fit that. So we rebuilt SeaLens from the ground up as a macOS app in SwiftUI, SwiftData and Tuist. It\'s free on the Mac App Store.',
      },
      {
        heading: 'Then the web',
        body: 'Not every lab runs on Macs. As tech lead, I led the SeaLens web app at sealens.app, built with React, TypeScript, Vite and Supabase, so any researcher or organisation can analyse reef footage in the browser. It has magic-link sign-in, resumable uploads, a guided tour on a sample clip, review and correction of every detection, population charts and data export. SeaLens is in a pilot phase with marine scientists in Bali, and is taking on more research and conservation teams as pilot partners.',
      },
      {
        heading: 'My role',
        points: [
          'Co-founder, and tech and marketing lead, from 2025.',
          'Co-led the production macOS app (SwiftUI, SwiftData, Tuist), bringing the machine-learning output into a workflow scientists can use.',
          'Led the web app (React, TypeScript, Vite, Supabase), so SeaLens works beyond the Mac.',
          'Own how SeaLens is positioned and how we reach out to scientists, conservation groups and partners.',
          'Presented SeaLens at executive showcases, including directly to Lisa Jackson, Apple\'s Vice President of Environment, Policy and Social Initiatives.',
        ],
      },
      {
        heading: 'Building the business',
        body: 'In 2026 SeaLens was selected for the Apple Developer Institute for Entrepreneurship in Jakarta, a six-month Apple program for early-stage startups built on Apple platforms. With mentorship from our Entrepreneur in Residence, Jaka Wiradisuria (Chief Commercial Officer at IONext), we worked through growth strategy, fundraising and investor pitching, validated which features scientists actually needed, and ran milestone-driven sprints toward a commercial launch. It changed how I think about SeaLens: not just a technical project, but a business solving a real problem. The next goal is real adoption by blue-tech organisations across the region.',
      },
      {
        heading: 'Recognition',
        points: [
          '1st place at the EU Conexus Innovation Contest 2025, which brought interest from marine science organisations in deploying and collaborating on SeaLens.',
          'Spotlight Team: 1 of 4 chosen across all Indonesian Apple Developer Academies.',
          'Presented to Lisa Jackson, Apple\'s Vice President of Environment, Policy and Social Initiatives.',
          'Presented to Indonesia\'s Minister of Industry, the Vice Minister of Communication and Digital Affairs, three Apple Directors, Livingseas Asia and the Singapore Oceanarium, one of the world\'s largest aquariums.',
          'Selected for, and graduated from, the Apple Developer Institute for Entrepreneurship.',
        ],
      },
      {
        heading: 'Read more',
        body: 'The story so far, as I wrote it along the way.',
        links: [
          {
            label: 'Where SeaLens began: reef monitoring with Living Seas in Bali',
            href: 'https://www.linkedin.com/posts/shreyasvenadan_appledeveloperacademy-aiforgood-swiftui-ugcPost-7421793440746848256-KhQU/',
          },
          {
            label: 'Rebuilding SeaLens for the Mac, and presenting to Apple',
            href: 'https://www.linkedin.com/posts/shreyasvenadan_appledeveloperacademy-sealens-aiforgood-ugcPost-7467823222361608192-rBml/',
          },
          {
            label: 'Building a product is one challenge. Explaining it clearly is another.',
            href: 'https://www.linkedin.com/posts/shreyasvenadan_building-a-product-is-one-challenge-explaining-ugcPost-7467846217863991296-PLZd/',
          },
          {
            label: 'Graduating from the Apple Developer Institute for Entrepreneurship',
            href: 'https://www.linkedin.com/posts/shreyasvenadan_appledeveloperinstitute-entrepreneurship-ugcPost-7514960950043549696-kjwx/',
          },
          { label: 'SeaLens on LinkedIn', href: 'https://www.linkedin.com/company/sealensapp/' },
        ],
      },
    ],
  },
  {
    title: 'MyKaleidoscope',
    inExperience: true,
    role: 'Spectrum Tuition',
    period: '2026',
    location: 'Melbourne, VIC',
    description:
      'Goal-tracking and personal development platform for Spectrum Tuition. Built onboarding and Wheel of Life assessment flows, plus Google Calendar integration to turn goal deadlines into events.',
    tech: ['Next.js', 'React', 'TypeScript', 'Express', 'Supabase', 'PostgreSQL', 'Tailwind CSS', 'Vitest', 'Playwright'],
    logo: `${import.meta.env.BASE_URL}spectrum-tuition-logo.png`,
    // The longer story, on its own page (/portfolio/mykaleidoscope/, Kaleidoscope.tsx).
    details: [
      {
        heading: 'The brief',
        body: 'Spectrum Tuition prepares students for entry and scholarship exams, and coaches students and adults on personal growth. Kaleidoscope Path turns that coaching method into a guided digital journey: rate where you are in life, pick one area to work on, turn it into a plan, put it in your calendar, and track your progress, then come back and reassess. For our RMIT capstone, a team of five of us built it for Spectrum over 12 weeks, as a web app and a native iOS app on one shared backend.',
      },
      {
        heading: 'What it does',
        points: [
          'Wheel of Life: rate ten areas of your life by dragging an interactive wheel or with sliders, then preview a radar chart of your strengths and focus areas before anything is saved. Students and adults each get their own ten areas.',
          'Focus area and Success Path: your lowest-rated area is suggested, and a four-step guided reflection turns it into a plan, saved step by step as you go.',
          'Your calendar: commit the plan to Google Calendar, Outlook, your device\'s calendar or an .ics file, with an optional reminder.',
          'Dashboard and quests: XP, active and past quests grouped by area, and every three tasks completed earns XP and a prompt to re-rate that area.',
          'The Spiral Path: a scroll-driven WebGL helix of your ten areas, each opening to its rating and quests.',
        ],
      },
      {
        heading: 'How we built it',
        body: 'The web app is Next.js 16 and React 19 in TypeScript, the iOS app SwiftUI, and both share one Supabase project for the database, sign-in and row-level security, so each learner can only ever read and write their own records, enforced by the database rather than the app. We ran it in Agile Scrum: six fortnightly sprints planned in Jira, a rotating scrum master, weekly calls with our product owner at Spectrum and our supervisor at RMIT, and code flowing through pull requests from feature branches to staging to main.',
      },
      {
        heading: 'My role',
        newColumn: true,
        points: [
          'Backend engineer on the web app, building core features and fixing the critical bugs.',
          'Built the onboarding journey: the first Wheel of Life, one area at a time, starting every area unrated without ever letting a gap be saved as a finished wheel, and a progress rail that carries on from the wheel into the reflection.',
          'Built how the Success Path reflection saves: each answer mapped onto the right student or adult record, a step at a time, so saving one step never wipes the ones beside it.',
          'Built the Add to Google Calendar link for Success Path activities: all-day events across month ends, year ends and leap days, special characters, and time zones.',
          'Wrote the access rules that decide whether someone is sent to sign in, to their wheel, or straight through, and made the redirect after sign-in only accept pages on the site.',
          'Fixed the first assessment saving only to the browser and never to the database; navigation lost in a merge that left new users unable to reach their first wheel; and a New Path button that did nothing.',
          'Added sign-out after three hours of inactivity, and date handling that uses your local day rather than UTC.',
          'Wrote 110 automated tests: 96 Vitest unit tests and 14 Playwright end-to-end tests of the onboarding wheel and the reflection.',
        ],
      },
      {
        heading: 'The team',
        body: 'Michael Angelo (scrum master and DevOps), Aaron Tran (frontend and UI), Atharva Shanware (iOS), Taniya Dastakeer (backend and QA) and me, with Thuy Pham of Spectrum Tuition as our product owner and Monisha Viswanathan as our supervisor at RMIT. That\'s the six of us on the call.',
      },
      {
        heading: 'Where it ended up',
        points: [
          'Handed over to Spectrum at the end of Semester 2, 2026, with a technical design, a developer guide and a test plan.',
          'All 374 unit tests passing at handover, plus end-to-end tests in Playwright on the web and XCTest on iOS.',
          'The Wheel of Life is shared with Spectrum\'s Scholarship Navigator team, for reuse across their other products.',
        ],
      },
    ],
  },
  {
    title: 'Machine Learning Projects',
    description:
      'Regression models predicting Melbourne Airbnb prices, classifiers predicting wildfire intensity across 7 global regions, and a histopathology image classifier for colon cancer cells using data augmentation and transfer learning.',
    tech: ['Python', 'Regression', 'Neural networks', 'Transfer learning'],
  },
  {
    title: 'This Website',
    description:
      'My interactive portfolio: a cel-shaded 3D island built from scratch in Three.js that you can play with (knock down coconuts, annoy the gulls, sink a pirate ship, start a storm), then scroll down into an underwater world. Custom toon and outline shaders, a procedurally generated reef, a day and night mode, and 3D scenes for each program page.',
    tech: ['React', 'TypeScript', 'Three.js', 'GLSL', 'Web Audio', 'Vite', 'Tailwind CSS'],
  },
  {
    title: 'Cloud Music Subscription Service',
    description:
      'Cloud-based music subscription service with a Python backend and RESTful APIs, hosted and managed on AWS infrastructure.',
    tech: ['Python', 'AWS EC2', 'S3', 'API Gateway', 'Lambda', 'DynamoDB'],
  },
  {
    title: 'Web Development with RMIT Data',
    description:
      'Multiple websites built on real RMIT data in an Agile Scrum team, with Figma prototypes, user stories, acceptance tests and unit testing.',
    tech: ['React', 'JavaScript', 'Java', 'MySQL', 'Figma'],
  },
  {
    title: 'Secure E-Commerce',
    description:
      'E-commerce applications integrating PayPal, Google Pay and reCAPTCHA, hardened through vulnerability assessments and simulated attacks.',
    tech: ['PHP', 'PayPal', 'Google Pay', 'reCAPTCHA'],
  },
]

export type Experience = {
  role: string
  org: string
  location?: string
  period: string
  // Its logo, in public/.
  logo?: string
  // Logo height as a Tailwind class; defaults to h-10.
  logoClass?: string
  // Its own page, if it has a longer story there.
  page?: string
  points: string[]
}

export const experience: Experience[] = [
  {
    role: 'Co-Founder, SeaLens',
    org: 'Apple Developer Institute for Entrepreneurship',
    logo: `${import.meta.env.BASE_URL}apple-developer-institute-logo.png`,
    logoClass: 'h-14',
    page: `${import.meta.env.BASE_URL}institute/`,
    location: 'Jakarta, Indonesia',
    period: '2026',
    points: [
      'Six-month Apple-run program for early-stage startups built on Apple platforms.',
      'Mentored by an Entrepreneur in Residence on growth strategy, fundraising and investor pitching.',
    ],
  },
  {
    role: 'iOS Developer',
    org: 'Apple Developer Academy @ BINUS',
    logo: `${import.meta.env.BASE_URL}apple-developer-academy-logo.png`,
    logoClass: 'h-14',
    page: `${import.meta.env.BASE_URL}academy/`,
    location: 'Bali, Indonesia',
    period: '2025',
    points: [
      'Selected among the top 3% of applicants globally for the inaugural cohort.',
      'Designed, built and shipped apps across iOS, watchOS and macOS through the full product lifecycle.',
    ],
  },
  {
    role: 'Bachelor of Software Engineering',
    org: 'RMIT University',
    logo: `${import.meta.env.BASE_URL}rmit-logo.png`,
    page: `${import.meta.env.BASE_URL}rmit/`,
    location: 'Melbourne, VIC',
    period: '2022 — 2026',
    points: [],
  },
]

// The note inside the message in a bottle on the sea floor (click the bottle
// to break it open). A body line can be plain text, or text followed by a link.
export const bottleNote = {
  title: 'you found it!',
  body: [
    "Most people never make it this far down. If you did, you're probably the kind of curious I like working with.",
    "I always wanted a personal website, but I didn't want mine to look like every other portfolio. So I gathered some inspiration and got to work on something that brings my creative side and my projects together in one place.",
    {
      text: 'If anything up there made you smile, let me know on Instagram: ',
      link: { label: '@shreyasvenadan', href: 'https://www.instagram.com/shreyasvenadan/' },
    },
  ] as (string | { text: string; link: { label: string; href: string } })[],
  signoff: '— shreyas',
  button: 'toss it back',
}

// The note in the treasure chest on the sea floor, which only opens once
// every discovery on the island has been found (src/lib/treasure.ts).
export const treasureNote: typeof bottleNote = {
  title: 'you found everything!',
  body: [
    "Every last secret on the island, found. That makes you one of the most curious people to ever visit this site, and honestly, I'm impressed.",
    'The treasure is yours. Enjoy the gold!',
  ],
  signoff: '— shreyas',
  button: 'keep the gold',
}
