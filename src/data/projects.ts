export type ProjectCategory = 'all' | 'ai-ml' | 'iot-hardware' | 'quantum';

export interface ProjectItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  category: Exclude<ProjectCategory, 'all'>;
  categoryLabel: string;
  achievement: string;
  implementationStatus: string;
  overview: string;
  problemStatement: string;
  proposedSolution: string;
  technologyStack: string[];
  features: string[];
  myContribution: string;
  screenshotPlaceholderPath: string;
  architectureDiagramPath: string;
  architectureDiagramAlt: string;
  architectureDiagramCaption: string;
  githubUrl: string | null;
  demoUrl: string | null;
}

export const PROJECTS: ProjectItem[] = [
  {
    id: 'novapass',
    slug: 'novapass',
    title: 'NovaPass',
    subtitle: 'Academic Smart Band',
    category: 'iot-hardware',
    categoryLabel: 'IoT & Wearable Hardware',
    achievement: 'Patents secured',
    implementationStatus: 'Academic concept & patent-secured hardware design',
    overview:
      'NovaPass is an academic smart band project engineered to streamline campus identity, attendance verification, and connected student workflows through a dedicated wearable form factor.',
    problemStatement:
      'Traditional campus ID cards and manual attendance processes create friction, queuing delays, and misplacement risks across daily academic routines.',
    proposedSolution:
      'A compact, wearable academic smart band designed around secure proximity identification and streamlined campus access integration.',
    technologyStack: ['Embedded IoT', 'Wearable Hardware Design', 'Wireless Identification'],
    features: [
      'Wearable academic band ergonomics',
      'Contactless campus verification concept',
      'Designed for low-friction student workflows',
    ],
    myContribution:
      'Co-conceptualized the system architecture, hardware-software workflow, and academic smart band design leading to secured patents.',
    screenshotPlaceholderPath: '/projects/novapass-preview.svg',
    architectureDiagramPath: '/projects/novapass-architecture.jpg',
    architectureDiagramAlt:
      'NovaPass academic smart band architecture diagram showing light sensor and operating modes feeding an ESP32 microcontroller with OLED display, wireless MQTT telemetry, and status dashboard.',
    architectureDiagramCaption:
      'Patent-secured academic smart band design showing ESP32 core, OLED display, light sensor, operating modes, and MQTT dashboard communication flow.',
    githubUrl: 'https://github.com/Geethareddy2007/nova-pass',
    demoUrl: null,
  },
  {
    id: 'spixa-mirchi-yard',
    slug: 'spixa-mirchi-yard',
    title: 'SPIXA / Mirchi Yard',
    subtitle: 'AI/ML & IoT Yard Intelligence',
    category: 'iot-hardware',
    categoryLabel: 'AI/ML & IoT',
    achievement: 'Top 3 in a college hackathon',
    implementationStatus: 'Hackathon prototype validated (Top 3 placement)',
    overview:
      'SPIXA / Mirchi Yard brings together IoT sensing and AI/ML analysis to support smarter monitoring and decision-making in agricultural yard environments.',
    problemStatement:
      'Agricultural produce yards face spoilage risks, inconsistent grading visibility, and manual monitoring bottlenecks during storage and trade.',
    proposedSolution:
      'An integrated IoT sensor telemetry and machine learning pipeline designed to monitor yard conditions and surface actionable quality insights.',
    technologyStack: ['Python', 'AI / Machine Learning', 'IoT Sensors', 'Web Dashboard'],
    features: [
      'Real-time environmental telemetry concept',
      'AI/ML pattern analysis for produce conditions',
      'Unified monitoring view for yard operators',
    ],
    myContribution:
      'Collaborated on AI/ML modeling, IoT integration architecture, and hackathon pitch delivery earning Top 3 honors.',
    screenshotPlaceholderPath: '/projects/spixa-preview.svg',
    architectureDiagramPath: '/projects/spixa-architecture.jpg',
    architectureDiagramAlt:
      'SPIXA Mirchi Yard conceptual IoT chili moisture monitoring architecture showing moisture probe, data collection, dashed telemetry link, mobile output alerts, and proposed AI/ML analysis.',
    architectureDiagramCaption:
      'Conceptual chili moisture monitoring flow distinguishing core sensor-to-mobile telemetry from proposed AI/ML analysis.',
    githubUrl: null,
    demoUrl: null,
  },
  {
    id: 'redflag-ai',
    slug: 'redflag-ai',
    title: 'RedFlag AI',
    subtitle: 'AI-Based Spam & Scam Detection',
    category: 'ai-ml',
    categoryLabel: 'AI & Cybersecurity',
    achievement: 'Top 5 at college level',
    implementationStatus: 'College-level prototype validated (Top 5)',
    overview:
      'RedFlag AI is an artificial intelligence system built to inspect suspicious messages and flag spam or scam patterns before users are misled.',
    problemStatement:
      'Phishing links, deceptive social engineering messages, and automated spam increasingly mimic legitimate alerts, putting everyday users at risk.',
    proposedSolution:
      'An AI classification workflow that evaluates message cues and linguistic indicators to surface clear scam warnings.',
    technologyStack: ['Python', 'AI / Machine Learning', 'NLP Classification', 'Web Interface'],
    features: [
      'Automated spam and scam risk flagging',
      'Readable warning indicators for end users',
      'Fast text evaluation pipeline',
    ],
    myContribution:
      'Designed the detection workflow, evaluated classification behavior, and presented the solution to earn a Top 5 college-level finish.',
    screenshotPlaceholderPath: '/projects/redflag-ai-preview.svg',
    architectureDiagramPath: '/projects/redflag-ai-architecture.svg',
    architectureDiagramAlt:
      'RedFlag AI spam and scam detection pipeline from Input Text through Preprocessing, NLTK Processing, Feature Extraction, ML Classifiers, Prediction, and FastAPI Response.',
    architectureDiagramCaption:
      'Unidirectional NLP classification pipeline mapping suspicious message input through NLTK processing, feature extraction, trained ML classifiers, prediction, and FastAPI response.',
    githubUrl: 'https://github.com/Geethareddy2007/redflag-ai',
    demoUrl: null,
  },
  {
    id: 'wiser-quantum',
    slug: 'wiser-quantum',
    title: 'WISER: Quantum Optimization',
    subtitle: 'Distributed Order Management',
    category: 'quantum',
    categoryLabel: 'Quantum Computing',
    achievement: 'Participation',
    implementationStatus: 'Completed quantum optimization exploration',
    overview:
      'Developed as part of the WISER Quantum track, this project explores how quantum optimization methods can model and improve distributed order management.',
    problemStatement:
      'Allocating orders across distributed nodes involves combinatorial constraints that grow rapidly in complexity under classical brute-force approaches.',
    proposedSolution:
      'Formulating distributed order assignment as an optimization problem suited for quantum-inspired and quantum circuit evaluation.',
    technologyStack: ['Python', 'Quantum Computing', 'Optimization Modeling'],
    features: [
      'Combinatorial formulation of order routing',
      'Quantum optimization workflow experimentation',
      'Structured comparison of constraint satisfaction',
    ],
    myContribution:
      'Built and explored optimization formulations during WISER Quantum Phase 1 and Phase 2.',
    screenshotPlaceholderPath: '/projects/wiser-quantum-preview.svg',
    architectureDiagramPath: '/projects/wiser-quantum-architecture.jpg',
    architectureDiagramAlt:
      'WISER Quantum Optimization workflow from Input Dataset through Preprocessing, Plant-Date Data, Optimization Logic, and Order Allocation Output.',
    architectureDiagramCaption:
      'Exploratory distributed order management workflow developed across WISER Quantum Phase 1 and Phase 2.',
    githubUrl: 'https://github.com/Geethareddy2007/nestle-dom-optimizer',
    demoUrl: null,
  },
  {
    id: 'ecoloop-ai',
    slug: 'ecoloop-ai',
    title: 'ECOLOOP AI',
    subtitle: 'Smart Organic Waste-to-Value Ecosystem',
    category: 'ai-ml',
    categoryLabel: 'AI/ML & Sustainability',
    achievement: 'Participation',
    implementationStatus: 'Concept & architecture submitted',
    overview:
      'ECOLOOP AI envisions a closed-loop smart ecosystem connecting organic waste generation with intelligent sorting, routing, and value recovery.',
    problemStatement:
      'Large volumes of organic waste are lost to landfills due to fragmented collection visibility and inefficient sorting.',
    proposedSolution:
      'An AI-guided coordination platform linking waste generators, smart categorization, and circular recovery channels.',
    technologyStack: ['AI / Machine Learning', 'IoT Concepts', 'Web Platform'],
    features: [
      'Organic waste classification concept',
      'Circular waste-to-value routing workflow',
      'Sustainability impact visibility',
    ],
    myContribution:
      'Co-designed the AI ecosystem model and circular value workflow for challenge submission.',
    screenshotPlaceholderPath: '/projects/ecoloop-ai-preview.svg',
    architectureDiagramPath: '/projects/ecoloop-ai-architecture.jpg',
    architectureDiagramAlt:
      'ECOLOOP AI conceptual smart organic waste-to-value ecosystem linking waste providers, collection teams, processing facilities, proposed IoT quantity tracking, analytics and forecasting, and compost and biogas outputs.',
    architectureDiagramCaption:
      'Proposed circular organic waste-to-value ecosystem illustrating collection flow, dashed IoT telemetry & forecasting layer, and compost/biogas recovery outputs.',
    githubUrl: null,
    demoUrl: null,
  },
  {
    id: 'desk-mate',
    slug: 'desk-mate',
    title: 'Desk Mate',
    subtitle: 'Personal Interactive Desk Pet',
    category: 'iot-hardware',
    categoryLabel: 'Personal Hardware & Interactive Companion',
    achievement: 'Personal build',
    implementationStatus: 'Code implemented, currently in testing',
    overview:
      'Desk Mate is a personal interactive desk pet created to bring expressive companion behavior and responsive micro-interactions right onto a study desk.',
    problemStatement:
      'Long solo coding and study sessions often feel sterile; an expressive physical desk companion adds warmth, subtle feedback, and personality.',
    proposedSolution:
      'A compact hardware-and-software interactive companion running custom behavioral states, facial animations, and responsive triggers.',
    technologyStack: ['C / Python', 'Embedded Hardware', 'Interactive State Logic'],
    features: [
      'Expressive animated companion states',
      'Interactive response logic (implemented)',
      'Compact desk-ready footprint',
    ],
    myContribution:
      'Sole creator — wrote the core interaction code and currently testing hardware/behavior edge cases.',
    screenshotPlaceholderPath: '/projects/desk-mate-preview.svg',
    architectureDiagramPath: '/projects/desk-mate-architecture.jpg',
    architectureDiagramAlt:
      'Desk Mate interactive desk companion architecture showing IR proximity sensor and touch petting input into an ESP32 controller driving OLED animated eyes, servo head movement, and planned optional audio output.',
    architectureDiagramCaption:
      'Hardware-software companion architecture with core sensors and outputs currently in testing, plus planned optional audio feedback.',
    githubUrl: null,
    demoUrl: null,
  },
  {
    id: 'smart-keychain',
    slug: 'smart-keychain',
    title: 'Smart Keychain',
    subtitle: 'Personal Connected Everyday Carry',
    category: 'iot-hardware',
    categoryLabel: 'Personal IoT & Embedded',
    achievement: 'Personal build',
    implementationStatus: 'Implementation in progress',
    overview:
      'Smart Keychain is an ongoing personal hardware project focused on making an everyday keychain smarter, traceable, and connected.',
    problemStatement:
      'Everyday keys are easy to misplace and lack lightweight connected awareness without bulky enclosures.',
    proposedSolution:
      'A pocket-sized smart keychain prototype integrating compact hardware logic and paired proximity/alert functionality.',
    technologyStack: ['Embedded C', 'IoT Hardware', 'Low-Power Design'],
    features: [
      'Ultra-compact keychain form factor goal',
      'Smart alert and proximity concept',
      'Active hardware & firmware iteration',
    ],
    myContribution:
      'Sole builder — currently developing hardware layout and embedded firmware.',
    screenshotPlaceholderPath: '/projects/smart-keychain-preview.svg',
    architectureDiagramPath: '/projects/smart-keychain-architecture.svg',
    architectureDiagramAlt:
      'Smart Keychain architecture diagram separating in-progress low-power embedded controller hardware from planned future wireless integration with Desk Mate and nearby alert signal.',
    architectureDiagramCaption:
      'Personal everyday-carry build separating in-progress embedded hardware from planned future Desk Mate wireless pairing and nearby alert integration.',
    githubUrl: null,
    demoUrl: null,
  },
];
