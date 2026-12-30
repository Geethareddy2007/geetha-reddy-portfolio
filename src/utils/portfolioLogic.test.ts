import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isClickInteraction,
  wrapCarouselIndex,
  getCircularOffset,
  getCarouselCardTransform,
  computeWaterRippleOffset,
  balancePortraitExposure,
  brightnessToAsciiChar,
  computeColoredAsciiRgb,
  computePortraitTone,
  filterProjectsByCategory,
  parseInitialViewFromSearch,
} from './portfolioLogic';
import {
  CAT_SPOT0_WORLD,
  CHIN_REST_RIGHT_LOCAL,
  ELBOW_POLE_RIGHT,
  FOREARM_LEN,
  KEYBOARD_HAND_LEFT_LOCAL,
  KEYBOARD_HAND_RIGHT_LOCAL,
  LEFT_EAR_CUP_LOCAL,
  MOUSE_WORLD_POS,
  RIGHT_EAR_CUP_LOCAL,
  SHOULDER_LEFT_TORSO,
  SHOULDER_RIGHT_TORSO,
  UPPER_ARM_LEN,
  computeEarCupHandTarget,
  createInitialPersonState,
  distance3,
  evaluateCatPetReach,
  evaluateMouseCuriosityPath,
  solveTwoBoneArmIK,
  stepPersonBehavior,
} from './personBehaviorLogic';
import { PROJECTS } from '../data/projects';
import {
  createSlidingWindowLimiter,
  createTtlResponseCache,
  FALLBACK_GEMINI_MODEL,
  getChatModelPlan,
  GIGI_AI_TITLE,
  GIGI_INPUT_PLACEHOLDER,
  GIGI_WELCOME_MESSAGE,
  isQuotaOrRateLimitError,
  isSafeLinkUrl,
  isTransientUpstreamError,
  normalizeChatCacheKey,
  parseSafeMessageSegments,
  PRIMARY_GEMINI_MODEL,
  validateChatMessages,
} from './gigiChatLogic';
import { buildGigiSystemInstruction } from '../data/gigiPortfolioContext';
import { GIGI_MASCOT_PINK, THEME_PALETTE } from '../theme/palette';
import {
  checkSubmissionCooldown,
  classifyBookPointerZone,
  ENTRIES_PER_PAGE,
  generateGuestbookEntryId,
  getPointerTurnDirection,
  getPublicApprovedEntries,
  isEdgeHoldZone,
  paginateGuestbookSpreads,
  resolveSwipeTurnDirection,
  validateGuestbookSubmission,
  type GuestbookEntryRecord,
} from './guestbookLogic';
import {
  DAY_LIGHTING_PRESET,
  DEFAULT_CURTAIN_STATE,
  DEFAULT_LIGHTING_MODE,
  EVENING_LIGHTING_PRESET,
  NIGHT_LIGHTING_PRESET,
  blendLightingScalar,
  computeResponsiveCameraFrame,
  getCurtainTargetMix,
  getEggStandAppearance,
  getLightingTargetWeights,
  lerpScalar,
  resolveLightingModeOnDoubleClick,
  resolveNextLightingModeOnSingleClick,
  stepLightingWeights,
  toggleCurtainState,
} from './roomLightingLogic';
import {
  DEFAULT_HEMISPHERE,
  EVENING_WINDOW_IMAGE,
  ROOM_CUBE_BOUNDS,
  SEASON_META,
  clampPointToRoomCube,
  detectSeasonFromDate,
  getSurfaceLandingY,
  inferHemisphereFromTimezoneAndLocale,
  isPointInsideRoomCube,
  isProtectedInteractiveZone,
} from './seasonalEnvironmentLogic';
import {
  DRAWER_IDS,
  DRAWER_META,
  DRAWER_PULL_DISTANCE,
  parseDrawerInteractiveId,
  stepDrawerOpenMixes,
  toggleDrawerSelection,
  type DrawerMixes,
} from './drawerLogic';
import { soundEngine } from './soundEngine';
import { EASTER_EGG_CONFIG } from '../data/easterEggs';
import {
  DRAWER_INTERACTION_OPEN_THRESHOLD,
  getOwningDrawerForEasterEgg,
  isEasterEggAccessible,
  parseEasterEggId,
  resolveEasterEggOverlay,
  selectInteractiveHit,
  startCrochetBounce,
  stepCrochetBounce,
} from './easterEggLogic';
import {
  VISION_AFFIRMATION,
  VISION_PIN_ITEMS,
  VISION_THEMES,
} from '../data/visionBoard';
import {
  DEFAULT_MUSIC_ENTRIES,
  MUSIC_CORNER_SUBTITLE,
  MUSIC_CORNER_TITLE,
  isValidPlaylistUrl,
} from '../data/musicCorner';
import {
  CAT_SLEEPING_SPOTS,
  ROOM_DESK_SHIFT_X,
  createInitialCatState,
  disturbCat,
  getCatPathWaypoints,
  isJumpTransition,
  petCat,
  pickNextCatSpot,
  stepCatBehavior,
  triggerCatStretch,
} from './catBehaviorLogic';
import {
  CAT_SOUND_ASSETS,
  canStartCatSound,
  chooseAmbientCatSound,
  choosePetCatSound,
  computeNextAmbientSoundDelay,
  getCatSoundAssetUrl,
} from './catAudioEngine';
import {
  formatVisitorLocalClock,
  getDeskClockDisplayLighting,
  resolveClockHour12,
} from './deskClockLogic';

test('isClickInteraction rejects drag movements beyond threshold', () => {
  assert.equal(isClickInteraction({ x: 100, y: 100 }, { x: 103, y: 104 }, 6), true);
  assert.equal(isClickInteraction({ x: 100, y: 100 }, { x: 125, y: 100 }, 6), false);
});

test('wrapCarouselIndex wraps positive and negative indices cleanly', () => {
  assert.equal(wrapCarouselIndex(-1, 12), 11);
  assert.equal(wrapCarouselIndex(12, 12), 0);
  assert.equal(wrapCarouselIndex(5, 12), 5);
});

test('getCircularOffset returns shortest signed distance in 12-item carousel', () => {
  assert.equal(getCircularOffset(11, 0, 12), -1);
  assert.equal(getCircularOffset(0, 11, 12), 1);
  assert.equal(getCircularOffset(3, 3, 12), 0);
});

test('getCarouselCardTransform highlights center card and angles neighbors', () => {
  const center = getCarouselCardTransform(0);
  assert.equal(center.isCenter, true);
  assert.equal(center.rotateY, 0);
  assert.equal(center.scale, 1);

  const right = getCarouselCardTransform(1);
  assert.equal(right.isCenter, false);
  assert.ok(right.rotateY < 0);
  assert.ok(right.scale < 1);
  assert.ok(right.translateZ < center.translateZ);
});

test('computeWaterRippleOffset displaces characters near pointer and settles to zero outside radius', () => {
  const near = computeWaterRippleOffset(120, 100, 100, 100, true, 140, 18, 0.5);
  assert.ok(near.dx > 0);
  assert.ok(near.intensity > 0);

  const far = computeWaterRippleOffset(400, 400, 100, 100, true, 140, 18, 0.5);
  assert.equal(far.dx, 0);
  assert.equal(far.dy, 0);
  assert.equal(far.intensity, 0);
});

test('brightnessToAsciiChar maps dark to space and bright to dense character', () => {
  assert.equal(brightnessToAsciiChar(0), ' ');
  assert.equal(brightnessToAsciiChar(255), '@');
});

test('filterProjectsByCategory filters accurately across all 7 projects', () => {
  assert.equal(filterProjectsByCategory(PROJECTS, 'all').length, 7);
  assert.equal(filterProjectsByCategory(PROJECTS, 'quantum').length, 1);
  assert.equal(filterProjectsByCategory(PROJECTS, 'ai-ml').length, 2);
  assert.equal(filterProjectsByCategory(PROJECTS, 'iot-hardware').length, 4);
});

test('parseInitialViewFromSearch handles explicit states and URL aliases including guestbook', () => {
  assert.equal(parseInitialViewFromSearch(''), 'ROOM');
  assert.equal(parseInitialViewFromSearch('?autostart=1'), 'PORTFOLIO_OPEN');
  assert.equal(parseInitialViewFromSearch('?view=laptop'), 'LAPTOP_IMAGE_DESKTOP');
  assert.equal(parseInitialViewFromSearch('?view=LAPTOP_IMAGE_DESKTOP'), 'LAPTOP_IMAGE_DESKTOP');
  assert.equal(parseInitialViewFromSearch('?view=ascii'), 'ASCII_OPEN');
  assert.equal(parseInitialViewFromSearch('?view=keyboard'), 'KEYBOARD_OPEN');
  assert.equal(parseInitialViewFromSearch('?view=guestbook'), 'GUESTBOOK_OPEN');
  assert.equal(parseInitialViewFromSearch('?view=guestbook-admin'), 'GUESTBOOK_ADMIN');
  assert.equal(parseInitialViewFromSearch('?view=PORTFOLIO_OPEN'), 'PORTFOLIO_OPEN');
});

test('Gigi AI constants match requested UI strings', () => {
  assert.equal(GIGI_AI_TITLE, 'Gigi AI');
  assert.equal(GIGI_INPUT_PLACEHOLDER, 'Ask me anything about Geetha...');
  assert.ok(GIGI_WELCOME_MESSAGE.includes("I'm Gigi, Geetha's AI assistant."));
});

test('validateChatMessages rejects empty or invalid payloads and accepts valid turns', () => {
  assert.equal(validateChatMessages(null).ok, false);
  assert.equal(validateChatMessages({ messages: [] }).ok, false);
  assert.equal(validateChatMessages({ messages: [{ role: 'user', content: '   ' }] }).ok, false);
  assert.equal(
    validateChatMessages({ messages: [{ role: 'assistant', content: 'Hi' }] }).ok,
    false
  );

  const valid = validateChatMessages({
    messages: [
      { role: 'user', content: 'Who is Geetha?' },
      { role: 'assistant', content: 'She is a CSE student.' },
      { role: 'user', content: '  Tell me about NovaPass  ' },
    ],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.messages?.length, 3);
  assert.equal(valid.messages?.[2]?.content, 'Tell me about NovaPass');
});

test('createSlidingWindowLimiter enforces max requests per window and recovers after window', () => {
  const limiter = createSlidingWindowLimiter(2, 1000);
  assert.equal(limiter.check('127.0.0.1', 100).allowed, true);
  assert.equal(limiter.check('127.0.0.1', 200).allowed, true);
  const blocked = limiter.check('127.0.0.1', 300);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(limiter.check('127.0.0.1', 1200).allowed, true);
});

test('parseSafeMessageSegments renders valid links, bold formatting, and blocks unsafe protocols', () => {
  assert.equal(isSafeLinkUrl('https://github.com/Geethareddy2007'), true);
  assert.equal(isSafeLinkUrl('mailto:24jr1a0581@gmail.com'), true);
  assert.equal(isSafeLinkUrl('javascript:alert(1)'), false);

  const segments = parseSafeMessageSegments(
    'Check **[NovaPass](https://github.com/Geethareddy2007)** and **Key Skill** or [bad](javascript:alert(1)) or https://www.linkedin.com/in/geethareddy2007.'
  );
  const links = segments.filter((s) => s.type === 'link');
  const bolds = segments.filter((s) => s.type === 'bold');
  assert.equal(links.length, 2);
  assert.equal(links[0].href, 'https://github.com/Geethareddy2007');
  assert.equal(links[0].bold, true);
  assert.equal(links[1].href, 'https://www.linkedin.com/in/geethareddy2007');
  assert.equal(bolds.length, 1);
  assert.equal(bolds[0].value, 'Key Skill');
});

test('buildGigiSystemInstruction includes all 7 projects, TFI internship, links, new room/personal context, and strict honesty guardrail', () => {
  const prompt = buildGigiSystemInstruction();
  for (const project of PROJECTS) {
    assert.ok(prompt.includes(project.title), `Missing project ${project.title}`);
  }
  assert.ok(prompt.includes('https://github.com/Geethareddy2007'));
  assert.ok(prompt.includes('24jr1a0581@gmail.com'));
  assert.ok(prompt.includes('TFI'));
  assert.ok(prompt.includes('Bhasyam Junior College'));
  assert.ok(prompt.includes('Loyola Public School'));
  assert.ok(prompt.includes('Taylor Swift'));
  assert.ok(prompt.includes('BTS'));
  assert.ok(prompt.includes('The Weeknd'));
  assert.ok(prompt.includes('Hindi songs'));
  assert.ok(prompt.includes('YOU CAN DO IT, BABY.'));
  assert.ok(prompt.includes('CAREER DREAMS'));
  assert.ok(prompt.includes('Maine Coon'));
  assert.ok(prompt.includes('crochet bunny'));
  assert.ok(prompt.includes('Window Library'));
  assert.ok(prompt.includes('12-hour'));
  assert.ok(prompt.includes('quiet golden hour'));
  assert.ok(prompt.includes("I don't have that information yet, but you can contact Geetha directly!"));
});

test('Balanced Romantic Earthy palette and pure-pink Gigi mascot tokens match specification', () => {
  assert.deepEqual(THEME_PALETTE.pink, {
    blush: '#E8BFC5',
    dustyRose: '#B76E79',
    soft: '#F3DDE0',
  });
  assert.deepEqual(THEME_PALETTE.brown, {
    cocoa: '#795548',
    deepEspresso: '#49372D',
    warmTaupe: '#A68A78',
  });
  assert.deepEqual(THEME_PALETTE.green, {
    sage: '#A3B18A',
    forest: '#344E41',
    softMint: '#D4E8D0',
  });
  assert.deepEqual(THEME_PALETTE.neutral, {
    warmCream: '#F7EFE5',
    ivory: '#FFFDF9',
    softBeige: '#E8DED2',
  });
  assert.equal(GIGI_MASCOT_PINK.bodyMain, '#E8BFC5');
  assert.equal(GIGI_MASCOT_PINK.shadow, '#B76E79');
  assert.equal(GIGI_MASCOT_PINK.highlight, '#F3DDE0');
});

test('Gigi AI model plan prioritizes fast gemini-3.5-flash-lite then skips to gemini-4-hydrogen during cooldown', () => {
  assert.equal(PRIMARY_GEMINI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(FALLBACK_GEMINI_MODEL, 'gemini-4-hydrogen');
  assert.deepEqual(getChatModelPlan(0, 1000), [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]);
  assert.deepEqual(getChatModelPlan(5000, 1000), [FALLBACK_GEMINI_MODEL]);
  assert.deepEqual(getChatModelPlan(5000, 5000), [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL]);

  assert.equal(isQuotaOrRateLimitError(429, 'Quota exceeded'), true);
  assert.equal(isQuotaOrRateLimitError(500, 'RESOURCE_EXHAUSTED'), true);
  assert.equal(isQuotaOrRateLimitError(500, 'Internal error'), false);

  assert.equal(isTransientUpstreamError(503, 'Service unavailable'), true);
  assert.equal(isTransientUpstreamError(429, 'RESOURCE_EXHAUSTED'), false);
});

test('normalizeChatCacheKey and createTtlResponseCache handle hits, TTL expiry, and LRU eviction', () => {
  assert.equal(normalizeChatCacheKey('  Who is   Geetha?! '), 'who is geetha');
  assert.equal(normalizeChatCacheKey('Hi...'), 'hi');

  const cache = createTtlResponseCache(2, 1000);
  cache.set('hi', 'Hello!', 100);
  cache.set('projects', 'Seven projects', 200);
  assert.equal(cache.get('hi', 300), 'Hello!');

  // Adding a 3rd entry evicts least recently used ('projects'), keeping 'hi'
  cache.set('contact', 'Email Geetha', 400);
  assert.equal(cache.size, 2);
  assert.equal(cache.get('projects', 500), null);
  assert.equal(cache.get('hi', 500), 'Hello!');

  // After TTL expires (100 + 1000 = 1100), 'hi' expires
  assert.equal(cache.get('hi', 1100), null);
});

test('validateGuestbookSubmission enforces bounds, sanitizes text, and blocks XSS/spam/bad doodles', () => {
  assert.equal(
    validateGuestbookSubmission({ authorName: '  ', message: 'Nice studio!' }).ok,
    false
  );
  assert.equal(
    validateGuestbookSubmission({ authorName: 'A', message: 'hi' }).ok,
    false
  );
  assert.equal(
    validateGuestbookSubmission({ authorName: 'Mallory', message: '<script>alert(1)</script>' }).ok,
    false
  );
  assert.equal(
    validateGuestbookSubmission({
      authorName: 'Attacker',
      message: 'Valid note text',
      doodleDataUrl: 'data:text/html;base64,PHNjcmlwdD4=',
    }).ok,
    false
  );
  assert.equal(
    validateGuestbookSubmission({
      authorName: 'Spammer',
      message: 'aaaaaaaaaaaaaaaaaaaa',
    }).ok,
    false
  );

  const okRes = validateGuestbookSubmission({
    authorName: '  Ananya  ',
    message: '  Loved your 3D desk setup!\n\n\n\nSo inspiring!  ',
    doodleDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    sticker: 'heart',
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.sanitized.authorName, 'Ananya');
    assert.equal(okRes.sanitized.message, 'Loved your 3D desk setup!\n\nSo inspiring!');
    assert.equal(okRes.sanitized.sticker, 'heart');
  }
});

test('checkSubmissionCooldown blocks rapid resubmission and generateGuestbookEntryId orders newest first', () => {
  assert.equal(checkSubmissionCooldown(null, 10_000, 25_000).allowed, true);
  const blocked = checkSubmissionCooldown(10_000, 20_000, 25_000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.waitSeconds, 15);
  assert.equal(checkSubmissionCooldown(10_000, 35_000, 25_000).allowed, true);

  const olderId = generateGuestbookEntryId(1_700_000_000_000, 'abc');
  const newerId = generateGuestbookEntryId(1_700_000_050_000, 'abc');
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(newerId));
  assert.ok(newerId < olderId);
});

test('getPublicApprovedEntries displays notes directly while hiding rejected and paginateGuestbookSpreads puts 1 note per page', () => {
  assert.equal(ENTRIES_PER_PAGE, 1);

  const sample: GuestbookEntryRecord[] = [
    {
      id: 'e1',
      authorName: 'Direct Visitor',
      message: 'Should appear directly',
      doodleDataUrl: '',
      sticker: 'none',
      status: 'pending',
      createdAtMs: 5000,
      moderatedAtMs: null,
    },
    {
      id: 'e2',
      authorName: 'Rejected Person',
      message: 'Legacy rejected stays hidden',
      doodleDataUrl: '',
      sticker: 'none',
      status: 'rejected',
      createdAtMs: 4000,
      moderatedAtMs: 4500,
    },
    {
      id: 'e3',
      authorName: 'Old Approved',
      message: 'First visit',
      doodleDataUrl: '',
      sticker: 'star',
      status: 'approved',
      createdAtMs: 1000,
      moderatedAtMs: 1500,
    },
    {
      id: 'e4',
      authorName: 'Newest Approved',
      message: 'Second visit',
      doodleDataUrl: '',
      sticker: 'heart',
      status: 'approved',
      createdAtMs: 3000,
      moderatedAtMs: 3500,
    },
    {
      id: 'e5',
      authorName: 'Middle Approved',
      message: 'Third visit',
      doodleDataUrl: '',
      sticker: 'flower',
      status: 'approved',
      createdAtMs: 2000,
      moderatedAtMs: 2500,
    },
  ];

  const visible = getPublicApprovedEntries(sample);
  assert.deepEqual(
    visible.map((e) => e.id),
    ['e1', 'e4', 'e5', 'e3']
  );

  // Desktop 2-page spread (1 entry per page = 2 entries per spread)
  const desktopSpreads = paginateGuestbookSpreads(sample, true, ENTRIES_PER_PAGE);
  assert.equal(desktopSpreads.length, 2);
  assert.equal(desktopSpreads[0].leftPage.entries.length, 1);
  assert.equal(desktopSpreads[0].rightPage?.entries.length, 1);
  assert.equal(desktopSpreads[0].leftPage.entries[0].id, 'e1');
  assert.equal(desktopSpreads[0].rightPage?.entries[0].id, 'e4');
  assert.equal(desktopSpreads[1].leftPage.entries[0].id, 'e5');
  assert.equal(desktopSpreads[1].rightPage?.entries[0].id, 'e3');

  // Mobile single-page spread (1 entry per page = 4 spreads)
  const mobileSpreads = paginateGuestbookSpreads(sample, false, ENTRIES_PER_PAGE);
  assert.equal(mobileSpreads.length, 4);
  assert.equal(mobileSpreads[0].leftPage.entries.length, 1);
  assert.equal(mobileSpreads[3].leftPage.entries[0].id, 'e3');
  assert.equal(mobileSpreads[0].rightPage, null);
});

test('diary page-turn helpers classify left/right clicks, edge long-hold zones, and touch swipes accurately', () => {
  assert.equal(classifyBookPointerZone(0.08), 'left-edge');
  assert.equal(classifyBookPointerZone(0.35), 'left-inner');
  assert.equal(classifyBookPointerZone(0.65), 'right-inner');
  assert.equal(classifyBookPointerZone(0.91), 'right-edge');

  assert.equal(isEdgeHoldZone(0.1), true);
  assert.equal(isEdgeHoldZone(0.4), false);
  assert.equal(isEdgeHoldZone(0.6), false);
  assert.equal(isEdgeHoldZone(0.85), true);

  assert.equal(getPointerTurnDirection(0.15), -1);
  assert.equal(getPointerTurnDirection(0.49), -1);
  assert.equal(getPointerTurnDirection(0.51), 1);
  assert.equal(getPointerTurnDirection(0.92), 1);

  assert.equal(resolveSwipeTurnDirection(-70, 8), 1);
  assert.equal(resolveSwipeTurnDirection(75, -10), -1);
  assert.equal(resolveSwipeTurnDirection(15, 4), 0);
  assert.equal(resolveSwipeTurnDirection(-45, 90), 0);
});

test('3-state lamp lighting transitions cleanly between Day (OFF), Evening (double-click), and Night (ON)', () => {
  assert.equal(resolveNextLightingModeOnSingleClick('day'), 'night');
  assert.equal(resolveNextLightingModeOnSingleClick('night'), 'day');
  assert.equal(resolveNextLightingModeOnSingleClick('evening'), 'day');
  assert.equal(resolveLightingModeOnDoubleClick(), 'evening');

  assert.deepEqual(getLightingTargetWeights('day'), { day: 1, evening: 0, night: 0 });
  assert.deepEqual(getLightingTargetWeights('evening'), { day: 0, evening: 1, night: 0 });
  assert.deepEqual(getLightingTargetWeights('night'), { day: 0, evening: 0, night: 1 });

  // Day mode (lamp OFF) uses bright natural illumination with lamp glow turned off
  assert.equal(DAY_LIGHTING_PRESET.backgroundHex, 0xf7efe5);
  assert.equal(DAY_LIGHTING_PRESET.lampLightIntensity, 0);
  assert.equal(DAY_LIGHTING_PRESET.teardropEmissiveIntensity, 0.06);

  // Evening mode (double-click) blends golden-sunset warmth smoothly between Day and Night
  assert.ok(EVENING_LIGHTING_PRESET.environmentIntensity > NIGHT_LIGHTING_PRESET.environmentIntensity);
  assert.ok(EVENING_LIGHTING_PRESET.environmentIntensity < DAY_LIGHTING_PRESET.environmentIntensity);
  assert.ok(EVENING_LIGHTING_PRESET.lampLightIntensity > 0);
  assert.ok(EVENING_LIGHTING_PRESET.lampLightIntensity < NIGHT_LIGHTING_PRESET.lampLightIntensity);

  // Night mode dims ambient cube lighting and turns the lamp warm yellow-amber
  assert.equal(NIGHT_LIGHTING_PRESET.teardropEmissiveHex, 0xffc45c);
  assert.equal(NIGHT_LIGHTING_PRESET.lampLightHex, 0xffd078);

  assert.equal(
    blendLightingScalar(10, 20, 30, { day: 0, evening: 1, night: 0 }),
    20
  );
  assert.equal(lerpScalar(0.62, 0.15, 0), 0.62);
  assert.equal(lerpScalar(0.62, 0.15, 1), 0.15);

  let weights = getLightingTargetWeights('night');
  let settled = false;
  for (let i = 0; i < 40; i++) {
    const res = stepLightingWeights(weights, getLightingTargetWeights('evening'), 0.04, 7.5);
    weights = res.weights;
    settled = res.settled;
    if (settled) break;
  }
  assert.equal(settled, true);
  assert.deepEqual(weights, { day: 0, evening: 1, night: 0 });
});

test('toggleCurtainState flips cleanly between closed and open and room defaults open with sound on, lamp on, curtains open', () => {
  assert.equal(soundEngine.isMuted(), false);
  assert.equal(DEFAULT_LIGHTING_MODE, 'night');
  assert.equal(DEFAULT_CURTAIN_STATE, 'open');
  assert.deepEqual(getLightingTargetWeights(DEFAULT_LIGHTING_MODE), { day: 0, evening: 0, night: 1 });
  assert.equal(getCurtainTargetMix(DEFAULT_CURTAIN_STATE), 1);
  assert.equal(toggleCurtainState('closed'), 'open');
  assert.equal(toggleCurtainState('open'), 'closed');
  assert.equal(getCurtainTargetMix('closed'), 0);
  assert.equal(getCurtainTargetMix('open'), 1);
});

test('getEggStandAppearance turns pink when sound is on and stays white when sound is off across all 3 lamp states', () => {
  const wDay = getLightingTargetWeights('day');
  const wEvening = getLightingTargetWeights('evening');
  const wNight = getLightingTargetWeights('night');

  const offDay = getEggStandAppearance(false, wDay);
  assert.equal(offDay.colorHex, 0xffffff);
  assert.equal(offDay.emissiveHex, 0xf7efe5);

  const offNight = getEggStandAppearance(false, wNight);
  assert.equal(offNight.colorHex, 0xffffff);
  assert.equal(offNight.emissiveHex, 0xf7efe5);

  const onDay = getEggStandAppearance(true, wDay);
  const onEvening = getEggStandAppearance(true, wEvening);
  const onNight = getEggStandAppearance(true, wNight);
  assert.equal(onDay.colorHex, 0xffaec7);
  assert.equal(onNight.emissiveHex, 0xff6b9d);
  assert.ok(onDay.emissiveIntensity < onEvening.emissiveIntensity);
  assert.ok(onEvening.emissiveIntensity < onNight.emissiveIntensity);
});

test('computeColoredAsciiRgb preserves warm natural skin, rose lips, and dark contrast on black canvas', () => {
  const skin = computeColoredAsciiRgb(195, 130, 95, 155);
  assert.ok(skin.r > skin.g && skin.g > skin.b);
  assert.ok(skin.r >= 200);

  const lips = computeColoredAsciiRgb(175, 80, 78, 115);
  assert.ok(lips.r > lips.g + 60 && lips.r > lips.b + 60);

  const darkEye = computeColoredAsciiRgb(26, 22, 20, 20);
  assert.ok(darkEye.r < 60 && darkEye.g < 60 && darkEye.b < 60);

  assert.ok(computePortraitTone(95) > 150);
  assert.ok(computePortraitTone(20) < 90);

  assert.ok(balancePortraitExposure(90, 1.0, false) > 105);
  assert.ok(balancePortraitExposure(24, 1.0, true) < 24);
  assert.ok(balancePortraitExposure(240, 0, false) < 220);
});

test('automatic season & passive hemisphere detection cover Northern/Southern zones cleanly', () => {
  assert.equal(DEFAULT_HEMISPHERE, 'north');
  assert.equal(inferHemisphereFromTimezoneAndLocale('America/New_York', 'en-US'), 'north');
  assert.equal(inferHemisphereFromTimezoneAndLocale('Asia/Kolkata', 'en-IN'), 'north');
  assert.equal(inferHemisphereFromTimezoneAndLocale('Australia/Sydney', 'en-AU'), 'south');
  assert.equal(inferHemisphereFromTimezoneAndLocale('America/Sao_Paulo', 'pt-BR'), 'south');
  assert.equal(inferHemisphereFromTimezoneAndLocale('Pacific/Auckland', 'en-NZ'), 'south');
  assert.equal(inferHemisphereFromTimezoneAndLocale(undefined, 'en-AU'), 'south');
  assert.equal(inferHemisphereFromTimezoneAndLocale(undefined, undefined), 'north');

  // Northern Hemisphere: Spring (Mar 1 - May 31), Summer (Jun 1 - Aug 31), Fall (Sep 1 - Nov 30), Winter (Dec 1 - Feb 29)
  assert.equal(detectSeasonFromDate(new Date(2026, 2, 1), 'north'), 'spring');
  assert.equal(detectSeasonFromDate(new Date(2026, 4, 31), 'north'), 'spring');
  assert.equal(detectSeasonFromDate(new Date(2026, 5, 1), 'north'), 'summer');
  assert.equal(detectSeasonFromDate(new Date(2026, 7, 31), 'north'), 'summer');
  assert.equal(detectSeasonFromDate(new Date(2026, 8, 1), 'north'), 'autumn');
  assert.equal(detectSeasonFromDate(new Date(2026, 10, 30), 'north'), 'autumn');
  assert.equal(detectSeasonFromDate(new Date(2026, 11, 1), 'north'), 'winter');
  assert.equal(detectSeasonFromDate(new Date(2024, 1, 29), 'north'), 'winter');

  // Southern Hemisphere shifts by 6 months
  assert.equal(detectSeasonFromDate(new Date(2026, 11, 18), 'south'), 'summer');
  assert.equal(detectSeasonFromDate(new Date(2026, 5, 15), 'south'), 'winter');
  assert.equal(detectSeasonFromDate(new Date(2026, 2, 15), 'south'), 'autumn');
  assert.equal(detectSeasonFromDate(new Date(2026, 8, 15), 'south'), 'spring');
});

test('all 9 seasonal window vista textures map cleanly', () => {
  assert.equal(SEASON_META.summer.morningWindowImage, '/assets/aistudio/image_2b7e9478.jpg');
  assert.equal(SEASON_META.summer.nightWindowImage, '/assets/aistudio/image_6ae97ddb.jpg');
  assert.equal(SEASON_META.winter.morningWindowImage, '/assets/aistudio/image_63d8fc2b.jpg');
  assert.equal(SEASON_META.winter.nightWindowImage, '/assets/aistudio/image_43718948.jpg');
  assert.equal(SEASON_META.autumn.morningWindowImage, '/assets/aistudio/image_cb81b88f.jpg');
  assert.equal(SEASON_META.autumn.nightWindowImage, '/assets/aistudio/image_ca109de0.jpg');
  assert.equal(SEASON_META.spring.morningWindowImage, '/assets/aistudio/image_34b13fa2.jpg');
  assert.equal(SEASON_META.spring.nightWindowImage, '/assets/aistudio/image_c12ae0ae.jpg');
  assert.equal(EVENING_WINDOW_IMAGE, '/assets/aistudio/image_115378e5.jpg');
});

test('seasonal particle boundaries and protected object exclusion stay confined to the 3D cube', () => {
  assert.equal(isPointInsideRoomCube(0, 1.2, 0), true);
  assert.equal(isPointInsideRoomCube(4.5, 1.2, 0), false);
  assert.equal(isPointInsideRoomCube(0, -1, 0), false);

  const clamped = clampPointToRoomCube(9, -3, -9);
  assert.equal(clamped.x, ROOM_CUBE_BOUNDS.maxX);
  assert.equal(clamped.y, ROOM_CUBE_BOUNDS.minY);
  assert.equal(clamped.z, ROOM_CUBE_BOUNDS.minZ);

  // Interactive props (keyboard, monitor, diary, lamp, person) shifted left stay clear
  assert.equal(isProtectedInteractiveZone(-0.22 + ROOM_DESK_SHIFT_X, -1.06), true);
  assert.equal(isProtectedInteractiveZone(-1.14 + ROOM_DESK_SHIFT_X, -0.92), true);
  assert.equal(getSurfaceLandingY(-0.22 + ROOM_DESK_SHIFT_X, -1.06), null);
  assert.equal(isProtectedInteractiveZone(2.15, -1.85), true); // left library tower
  assert.equal(isProtectedInteractiveZone(1.5, -1.85), true); // broader left library tower front
  assert.ok(getSurfaceLandingY(1.2, 1.8) !== null);
  assert.equal(getSurfaceLandingY(-0.35, 0.28), 0.04); // open area of rug moved under the study chair
  assert.equal(getSurfaceLandingY(2.18, 0.2), 0.445); // new window seat cushion
  assert.equal(getSurfaceLandingY(1.6, 0.2), 0.445); // broader window seat cushion front
});

test('interactive desk drawers order 1..4 top-to-bottom, open individually, and slide smoothly', () => {
  assert.deepEqual(DRAWER_IDS, [0, 1, 2, 3]);
  assert.equal(DRAWER_META[0].title, 'My Reading Corner');
  assert.equal(DRAWER_META[1].title, 'IoT Workshop');
  assert.equal(DRAWER_META[2].title, 'Crochet Corner');
  assert.equal(DRAWER_META[3].title, 'Beads & Little Creations');
  assert.ok(DRAWER_PULL_DISTANCE >= 0.48 && DRAWER_PULL_DISTANCE <= 0.6);

  assert.equal(parseDrawerInteractiveId('drawer-1'), 0);
  assert.equal(parseDrawerInteractiveId('drawer-4'), 3);
  assert.equal(parseDrawerInteractiveId('lamp'), null);

  let open = toggleDrawerSelection(null, 0);
  assert.equal(open, 0);
  open = toggleDrawerSelection(open, 1);
  assert.equal(open, 1);
  open = toggleDrawerSelection(open, 1);
  assert.equal(open, null);

  let mixes: DrawerMixes = [0, 0, 0, 0];
  let settled = false;
  for (let i = 0; i < 40; i++) {
    const step = stepDrawerOpenMixes(mixes, 2, 0.04, 9.5);
    mixes = step.mixes;
    settled = step.settled;
    if (settled) break;
  }
  assert.equal(settled, true);
  assert.deepEqual(mixes, [0, 0, 1, 0]);
});

test('hidden room Easter eggs handle config, accessibility, hit priority, zero-popup crochet rule, and bounce animation', () => {
  assert.equal(
    EASTER_EGG_CONFIG.stickyNote.message,
    "You're doing better than you think. Keep going."
  );
  assert.ok(EASTER_EGG_CONFIG.bookmark.note.trim().length > 0);
  assert.ok(EASTER_EGG_CONFIG.polaroid.caption.trim().length > 0);

  assert.equal(parseEasterEggId('sticky-note'), 'sticky-note');
  assert.equal(parseEasterEggId('bookmark'), 'bookmark');
  assert.equal(parseEasterEggId('crochet-friend'), 'crochet-friend');
  assert.equal(parseEasterEggId('polaroid'), 'polaroid');
  assert.equal(parseEasterEggId('monitor'), null);

  const closedMixes: DrawerMixes = [0, 0, 0, 0];
  const d1Open: DrawerMixes = [DRAWER_INTERACTION_OPEN_THRESHOLD, 0, 0, 0];
  const d3Open: DrawerMixes = [0, 0, DRAWER_INTERACTION_OPEN_THRESHOLD, 0];

  assert.equal(isEasterEggAccessible('sticky-note', closedMixes), true);
  assert.equal(isEasterEggAccessible('polaroid', closedMixes), true);
  assert.equal(isEasterEggAccessible('bookmark', closedMixes), false);
  assert.equal(isEasterEggAccessible('bookmark', d1Open), true);
  assert.equal(isEasterEggAccessible('crochet-friend', closedMixes), false);
  assert.equal(isEasterEggAccessible('crochet-friend', d3Open), true);

  assert.equal(getOwningDrawerForEasterEgg('sticky-note'), null);
  assert.equal(getOwningDrawerForEasterEgg('polaroid'), null);
  assert.equal(getOwningDrawerForEasterEgg('bookmark'), 0);
  assert.equal(getOwningDrawerForEasterEgg('crochet-friend'), 2);

  assert.equal(resolveEasterEggOverlay('crochet-friend'), null);
  assert.equal(resolveEasterEggOverlay('sticky-note'), 'sticky-note');
  assert.equal(resolveEasterEggOverlay('bookmark'), 'bookmark');
  assert.equal(resolveEasterEggOverlay('polaroid'), 'polaroid');

  assert.equal(selectInteractiveHit([]), null);
  assert.equal(selectInteractiveHit(['drawer-1', 'bookmark']), 'bookmark');
  assert.equal(selectInteractiveHit(['drawer-3', 'crochet-friend']), 'crochet-friend');
  assert.equal(selectInteractiveHit(['monitor', 'sticky-note']), 'monitor');
  assert.equal(selectInteractiveHit(['drawer-1']), 'drawer-1');

  let state = startCrochetBounce();
  assert.equal(state.active, true);
  const mid = stepCrochetBounce(state, 0.12);
  state = mid.state;
  assert.equal(mid.pose.active, true);
  assert.ok(mid.pose.bodyOffsetY > 0);
  assert.notEqual(mid.pose.headRotZ, 0);

  let finalPose = mid.pose;
  for (let i = 0; i < 30; i++) {
    const next = stepCrochetBounce(state, 0.05);
    state = next.state;
    finalPose = next.pose;
    if (!state.active) break;
  }
  assert.equal(state.active, false);
  assert.equal(finalPose.active, false);
  assert.equal(finalPose.bodyOffsetY, 0);
  assert.equal(finalPose.bodyScaleY, 1);
  assert.equal(finalPose.headRotZ, 0);
});

test('personal vision board includes affirmation and all 5 themes with required imagery/dreams', () => {
  assert.equal(VISION_AFFIRMATION, 'YOU CAN DO IT, BABY.');
  assert.deepEqual(
    VISION_THEMES.map((t) => t.label),
    ['CAREER DREAMS', 'EDUCATION', 'DREAM LIFESTYLE', 'TRAVEL THE WORLD', 'PERSONAL DREAMS']
  );

  for (const theme of VISION_THEMES) {
    assert.ok(VISION_PIN_ITEMS.some((p) => p.theme === theme.id), `Missing pins for ${theme.id}`);
  }
  const combinedText = VISION_PIN_ITEMS.map((p) => `${p.title} ${p.caption} ${p.note}`).join(' ');
  assert.ok(combinedText.includes('Paris'));
  assert.ok(combinedText.includes('London'));
  assert.ok(combinedText.includes('New York'));
  assert.ok(combinedText.includes('Northern Lights'));
  assert.ok(combinedText.includes('3D printer'));
  assert.ok(combinedText.includes('GATE'));
});

test('music corner uses exact card copy, remaining entries, zero invented URLs, and safe URL validation', () => {
  assert.equal(MUSIC_CORNER_TITLE, 'THE SOUNDTRACK OF MY LIFE');
  assert.equal(MUSIC_CORNER_SUBTITLE, 'Different songs, different moods, endless memories.');
  assert.deepEqual(
    DEFAULT_MUSIC_ENTRIES.map((e) => e.label),
    ['Taylor Swift', 'BTS', 'The Weeknd', 'Hindi songs']
  );
  assert.ok(DEFAULT_MUSIC_ENTRIES.every((e) => e.playlistUrl === null));

  assert.equal(isValidPlaylistUrl('https://open.spotify.com/playlist/123'), true);
  assert.equal(isValidPlaylistUrl('javascript:alert(1)'), false);
  assert.equal(isValidPlaylistUrl('not a url'), false);
});

test('roaming cat visits all 7 invisible room surfaces (desk, CPU, lap, window, floor), sleeps when tired, and reacts happily to petting', () => {
  assert.equal(CAT_SLEEPING_SPOTS.length, 7);
  const surfaces = new Set(CAT_SLEEPING_SPOTS.map((s) => s.surface));
  assert.equal(surfaces.has('desk'), true);
  assert.equal(surfaces.has('cpu'), true);
  assert.equal(surfaces.has('lap'), true);
  assert.equal(surfaces.has('window'), true);
  assert.equal(surfaces.has('floor'), true);

  let state = createInitialCatState();
  assert.equal(state.phase, 'sleeping');
  assert.equal(state.currentSpot, 5);

  // Step forward until cat naturally calls for pets with sound + calling posture (accounts for sleeping stretch)
  let sawCall = false;
  for (let i = 0; i < 260; i++) {
    const step = stepCatBehavior(state, 0.08, 0.4 + i * 0.08);
    state = step.state;
    if (step.state.wantsPetCalls >= 1 && step.pose.callingAmount > 0.1) {
      sawCall = true;
      break;
    }
  }
  assert.equal(sawCall, true);

  // Petting triggers happy squinted eyes, increments petCount, and clears calling cue
  state = petCat(state);
  assert.equal(state.phase, 'happy');
  assert.equal(state.petCount, 1);
  assert.equal(state.callingTimer, 0);
  const happyStep = stepCatBehavior(state, 0.2, 0.2);
  assert.equal(happyStep.pose.happyEyes, true);
  assert.ok(happyStep.pose.happyAmount > 0.2);
  assert.equal(happyStep.pose.callingAmount, 0);

  // Step through full happy duration back to sleep
  for (let i = 0; i < 40; i++) {
    state = stepCatBehavior(state, 0.08, 0.4 + i * 0.08).state;
    if (state.phase === 'sleeping') break;
  }
  assert.equal(state.phase, 'sleeping');

  const visited = new Set<number>([state.currentSpot]);
  for (let click = 0; click < 7; click++) {
    const prevSpot = state.currentSpot;
    state = disturbCat(state);
    assert.equal(state.phase, 'waking');
    assert.notEqual(state.targetSpot, prevSpot);

    const path = getCatPathWaypoints(prevSpot, state.targetSpot);
    assert.ok(path.length >= 2);
    for (const p of path) {
      assert.ok(p.x >= -3.5 && p.x <= 2.5, `cat x out of room bounds: ${p.x}`);
      assert.ok(p.z >= -2.1 && p.z <= 1.2, `cat z out of room bounds: ${p.z}`);
      assert.ok(p.y >= 0.04, `cat y below floor: ${p.y}`);
    }

    const expectJump = isJumpTransition(prevSpot, state.targetSpot);
    let elapsed = 0;
    let sawWalk = false;
    let sawJump = false;
    let sawStretch = false;
    for (let i = 0; i < 320; i++) {
      elapsed += 0.08;
      const step = stepCatBehavior(state, 0.08, elapsed);
      state = step.state;
      if (step.pose.stretchFactor > 0.2) sawStretch = true;
      if (step.state.phase === 'walking') sawWalk = true;
      if (step.state.phase === 'jumping') {
        sawJump = true;
        assert.equal(step.pose.walkAmount, 0, 'cat must not walk mid-air while jumping');
        assert.ok(step.pose.jumpAmount >= 0 && step.pose.jumpAmount <= 1);
      }
      if (state.phase === 'sleeping') break;
    }
    assert.equal(sawStretch, true);
    if (expectJump) {
      assert.equal(sawJump, true, `expected jump from ${prevSpot} to ${state.targetSpot}`);
      assert.equal(sawWalk, false, `unexpected walk on jump route ${prevSpot} -> ${state.targetSpot}`);
    } else {
      assert.equal(sawWalk, true, `expected walk from ${prevSpot} to ${state.targetSpot}`);
    }
    assert.equal(state.phase, 'sleeping');
    visited.add(state.currentSpot);
  }
  assert.equal(visited.size, 7);
  assert.notEqual(pickNextCatSpot(0, 1), 0);
  // Explicit verification for CPU and floor jumps
  assert.equal(isJumpTransition(0, 3), true); // desk -> CPU
  assert.equal(isJumpTransition(3, 6), true); // CPU -> floor
  assert.equal(isJumpTransition(6, 5), true); // floor -> window
  assert.equal(isJumpTransition(1, 0), false); // desk -> desk stays a stroll
});

test('cat audio engine maps wake, ignored, and pet triggers to the uploaded MP3 recordings and enforces mute/activation/non-overlap', () => {
  assert.equal(
    canStartCatSound({ muted: true, userActivated: true, nowMs: 1000, activeUntilMs: 0 }),
    false
  );
  assert.equal(
    canStartCatSound({ muted: false, userActivated: false, nowMs: 1000, activeUntilMs: 0 }),
    false
  );
  assert.equal(
    canStartCatSound({ muted: false, userActivated: true, nowMs: 500, activeUntilMs: 1000 }),
    false
  );
  assert.equal(
    canStartCatSound({ muted: false, userActivated: true, nowMs: 1200, activeUntilMs: 1000 }),
    true
  );

  assert.equal(
    getCatSoundAssetUrl('wake'),
    '/assets/aistudio/u_3bq3o61h8u-meow-643762_75046b80.mp3'
  );
  assert.equal(
    getCatSoundAssetUrl('ignored'),
    '/assets/aistudio/freesound_community-cats-meow-81221_238f35bc.mp3'
  );
  assert.equal(
    getCatSoundAssetUrl('pet'),
    '/assets/aistudio/dragon-studio-cute-cat-meow-472372_efddb3d0.mp3'
  );
  assert.equal(Object.keys(CAT_SOUND_ASSETS).length, 3);

  assert.equal(chooseAmbientCatSound('sleeping', 0.1), 'ignored');
  assert.equal(chooseAmbientCatSound('idle', 0.5), 'ignored');

  const pet1 = choosePetCatSound(1, 0.9);
  assert.equal(pet1.primary, 'pet');
  assert.equal(pet1.followUpMeow, false);

  const sleepDelay = computeNextAmbientSoundDelay('sleeping', 0.5);
  const awakeDelay = computeNextAmbientSoundDelay('idle', 0.5);
  assert.ok(sleepDelay > awakeDelay);
  assert.ok(sleepDelay >= 16 && sleepDelay <= 36);
  assert.ok(awakeDelay >= 11 && awakeDelay <= 23);

  // Verify sleeping stretch & organic micro-motion fields exist and trigger during nap
  let state = createInitialCatState();
  let sawSleepStretch = false;
  let sawMicroMotion = false;
  for (let i = 0; i < 260; i++) {
    const step = stepCatBehavior(state, 0.08, i * 0.08);
    state = step.state;
    if (state.phase === 'sleeping_stretch') sawSleepStretch = true;
    if (
      Math.abs(step.pose.bodyRoll) > 0.01 ||
      Math.abs(step.pose.earTwitchR) > 0.01 ||
      Math.abs(step.pose.pawTwitchL) > 0.01
    ) {
      sawMicroMotion = true;
    }
  }
  assert.equal(sawSleepStretch, true);
  assert.equal(sawMicroMotion, true);
});

test('visitor local digital desk clock handles timezones, DST, 12h/24h locales, fallback, and lighting adaptation', () => {
  // 2026-01-15 15:05:04 UTC -> EST (-5h) = 10:05:04 AM, IST (+5:30) = 20:35:04
  const winterUtc = new Date('2026-01-15T15:05:04Z');
  const est = formatVisitorLocalClock(winterUtc, { timeZone: 'America/New_York', locale: 'en-US' });
  assert.equal(est.hours, '10');
  assert.equal(est.minutes, '05');
  assert.equal(est.seconds, '04');
  assert.equal(est.period, 'AM');
  assert.equal(est.hour12, true);
  assert.equal(est.colonVisible, true);

  // 2026-07-15 15:05:05 UTC -> EDT (-4h, DST active) = 11:05:05 AM
  const summerUtc = new Date('2026-07-15T15:05:05Z');
  const edt = formatVisitorLocalClock(summerUtc, { timeZone: 'America/New_York', locale: 'en-US' });
  assert.equal(edt.hours, '11');
  assert.equal(edt.minutes, '05');
  assert.equal(edt.seconds, '05');
  assert.equal(edt.period, 'AM');
  assert.equal(edt.colonVisible, false);

  // 12-hour clock is always the default even in 24-hour locales (en-GB in Asia/Kolkata -> 08:35:04 PM)
  const istDefault = formatVisitorLocalClock(winterUtc, { timeZone: 'Asia/Kolkata', locale: 'en-GB' });
  assert.equal(istDefault.hour12, true);
  assert.equal(istDefault.hours, '08');
  assert.equal(istDefault.minutes, '35');
  assert.equal(istDefault.period, 'PM');

  // Explicit 24-hour override still supported when requested
  const ist24 = formatVisitorLocalClock(winterUtc, {
    timeZone: 'Asia/Kolkata',
    locale: 'en-GB',
    hour12: false,
  });
  assert.equal(ist24.hour12, false);
  assert.equal(ist24.hours, '20');
  assert.equal(ist24.minutes, '35');
  assert.equal(ist24.period, '');

  // Graceful fallback on invalid timezone string
  const fallback = formatVisitorLocalClock(winterUtc, { timeZone: 'Invalid/Zone_XYZ', locale: 'en-US' });
  assert.equal(fallback.minutes.length, 2);
  assert.equal(fallback.seconds.length, 2);
  assert.equal(fallback.hour12, true);
  assert.equal(resolveClockHour12('en-GB'), false);
  assert.equal(resolveClockHour12('en-US'), true);

  // Lighting adaptation across Day, Evening, and Night lamp states
  const dayL = getDeskClockDisplayLighting(getLightingTargetWeights('day'));
  const eveningL = getDeskClockDisplayLighting(getLightingTargetWeights('evening'));
  const nightL = getDeskClockDisplayLighting(getLightingTargetWeights('night'));
  assert.ok(dayL.screenEmissiveIntensity < eveningL.screenEmissiveIntensity);
  assert.ok(eveningL.screenEmissiveIntensity < nightL.screenEmissiveIntensity);
});

test('natural seated person animations preserve 2-bone IK lengths, blink, type, stretch, and pet only reachable calm cats', () => {
  // 1. Analytic 2-bone IK preserves exact segment lengths and clamps unreachable targets safely
  const reachableTarget = { x: 0.14, y: 0.2, z: -0.5 };
  const ikOk = solveTwoBoneArmIK(SHOULDER_RIGHT_TORSO, reachableTarget, ELBOW_POLE_RIGHT);
  assert.equal(ikOk.clamped, false);
  assert.ok(Math.abs(distance3(SHOULDER_RIGHT_TORSO, ikOk.elbow) - UPPER_ARM_LEN) < 1e-4);
  assert.ok(Math.abs(distance3(ikOk.elbow, ikOk.hand) - FOREARM_LEN) < 1e-4);

  const farTarget = { x: 2.5, y: 1.5, z: -2.0 };
  const ikClamped = solveTwoBoneArmIK(SHOULDER_RIGHT_TORSO, farTarget, ELBOW_POLE_RIGHT);
  assert.equal(ikClamped.clamped, true);
  assert.ok(distance3(SHOULDER_RIGHT_TORSO, ikClamped.hand) < UPPER_ARM_LEN + FOREARM_LEN);

  // 2. Reach gating: lap (spot 4) and desk-right (spot 0) are reachable when calm; CPU (3), desk-left (1), window (5), rug (6) are not
  const lapCat = {
    spot: 4 as const,
    phase: 'sleeping',
    headWorldPos: { x: -1.28, y: 1.24, z: -0.34 },
    backWorldPos: { x: -1.28, y: 1.21, z: -0.46 },
  };
  assert.equal(evaluateCatPetReach(lapCat).reachable, true);
  assert.equal(evaluateCatPetReach({ ...lapCat, phase: 'jumping' }).reachable, false);

  const deskRightCat = {
    spot: 0 as const,
    phase: 'sleeping',
    headWorldPos: { x: -0.38, y: 1.34, z: -0.78 },
    backWorldPos: { x: -0.38, y: 1.31, z: -0.88 },
  };
  assert.equal(evaluateCatPetReach(deskRightCat).reachable, true);

  const cpuCat = {
    spot: 3 as const,
    phase: 'sleeping',
    headWorldPos: { x: 0.1, y: 2.18, z: -1.42 },
    backWorldPos: { x: 0.1, y: 2.15, z: -1.48 },
  };
  assert.equal(evaluateCatPetReach(cpuCat).reachable, false);

  // 3. Long simulation verifies blinking, typing, stretching, and gentle petting occur naturally without NaN
  let st = createInitialPersonState(4242);
  let sawBlink = false;
  let sawTyping = false;
  let sawStretch = false;
  let sawPet = false;
  let elapsed = 0;

  for (let i = 0; i < 2400; i++) {
    const dt = 0.05;
    elapsed += dt;
    const cat = i > 500 && i < 1500 ? lapCat : cpuCat;
    const res = stepPersonBehavior(st, dt, elapsed, cat, false);
    st = res.state;
    const p = res.pose;
    assert.ok(Number.isFinite(p.torsoPitch) && Number.isFinite(p.headYaw));
    assert.ok(Number.isFinite(p.rightHandTarget.x) && Number.isFinite(p.leftHandTarget.y));
    if (p.blinkAmount > 0.5) sawBlink = true;
    if (p.phase === 'typing') sawTyping = true;
    if (p.phase === 'stretching') sawStretch = true;
    if (p.pettingContact) sawPet = true;
  }

  assert.equal(sawBlink, true, 'Expected natural blinking');
  assert.equal(sawTyping, true, 'Expected typing sessions');
  assert.equal(sawStretch, true, 'Expected stretching session');
  assert.equal(sawPet, true, 'Expected natural petting when cat rested on lap');

  // 4. Reduced motion keeps Geetha calm and hands aligned over the keyboard
  const rm = stepPersonBehavior(createInitialPersonState(), 0.05, 5.0, lapCat, true);
  assert.equal(rm.pose.phase, 'idle');
  assert.equal(rm.pose.pettingContact, false);
  assert.equal(rm.pose.smileBoost, 0);
  assert.equal(rm.pose.lookingAtCatAmount, 0);
  assert.equal(rm.pose.catSlowBlinkAmount, 0);
  assert.equal(rm.pose.requestCatStretch, false);
  assert.equal(rm.pose.interruptOffset.active, false);
  assert.deepEqual(rm.pose.leftHandTarget, KEYBOARD_HAND_LEFT_LOCAL);
  assert.deepEqual(rm.pose.rightHandTarget, KEYBOARD_HAND_RIGHT_LOCAL);
});

test('coordinated human-cat behaviors: work breaks, mutual gaze with slow blink, keyboard interrupt clearance, and synchronized stretching', () => {
  // 1. triggerCatStretch only activates when the cat is resting calmly
  const sleepingCat = createInitialCatState();
  assert.equal(triggerCatStretch(sleepingCat).phase, 'sleeping_stretch');
  assert.equal(triggerCatStretch({ ...sleepingCat, phase: 'idle' }).phase, 'sleeping_stretch');
  assert.equal(triggerCatStretch({ ...sleepingCat, phase: 'jumping' }).phase, 'jumping');
  assert.equal(triggerCatStretch({ ...sleepingCat, phase: 'walking' }).phase, 'walking');
  assert.equal(triggerCatStretch({ ...sleepingCat, phase: 'happy' }).phase, 'happy');
  assert.equal(triggerCatStretch({ ...sleepingCat, phase: 'waking' }).phase, 'waking');

  // 2. Long multi-spot simulation verifies all 4 new coordinated interactions trigger cleanly
  const spot0Cat = {
    spot: 0 as const,
    phase: 'sleeping',
    headWorldPos: { x: -0.38, y: 1.34, z: -0.78 },
    backWorldPos: { x: -0.38, y: 1.31, z: -0.88 },
  };
  let st = createInitialPersonState(9001);
  let sawBreak = false;
  let sawMutualLook = false;
  let sawSmileBoost = false;
  let sawCatSlowBlink = false;
  let sawInterrupt = false;
  let sawSyncStretchRequest = false;
  let sawInterruptPet = false;
  let elapsed = 0;

  for (let i = 0; i < 6000; i++) {
    const dt = 0.05;
    elapsed += dt;
    const res = stepPersonBehavior(st, dt, elapsed, spot0Cat, false);
    st = res.state;
    const p = res.pose;

    // Mutual exclusion: never pet while typing, breaking, stretching, or just looking
    if (
      p.phase === 'typing' ||
      p.phase === 'break' ||
      p.phase === 'stretching' ||
      p.phase === 'looking_at_cat'
    ) {
      assert.equal(p.pettingContact, false, `Unexpected pettingContact during ${p.phase}`);
    }

    // Clearance check: during keyboard interrupt, cat center stays well right of keyboard edge (-1.06)
    if (p.interruptOffset.active && p.interruptOffset.mode === 'keyboard_interrupt') {
      const catWorldX = spot0Cat.headWorldPos.x + p.interruptOffset.x;
      assert.ok(catWorldX >= -0.78, `Cat interrupt too close to keyboard: x=${catWorldX}`);
      assert.ok(p.interruptOffset.z <= 0.01 && p.interruptOffset.z >= -0.15);
    }

    if (p.phase === 'break' && (Math.abs(p.shoulderRollL) > 0.02 || Math.abs(p.shoulderRollR) > 0.02)) {
      sawBreak = true;
    }
    if (p.phase === 'looking_at_cat' && p.lookingAtCatAmount > 0.4) {
      sawMutualLook = true;
    }
    if (p.smileBoost > 0.4) sawSmileBoost = true;
    if (p.catSlowBlinkAmount > 0.4) sawCatSlowBlink = true;
    if (p.phase === 'cat_interrupt') {
      sawInterrupt = true;
      if (p.pettingContact) sawInterruptPet = true;
    }
    if (p.requestCatStretch) sawSyncStretchRequest = true;
  }

  assert.equal(sawBreak, true, 'Expected natural work break with shoulder rolls');
  assert.equal(sawMutualLook, true, 'Expected mutual gaze moment');
  assert.equal(sawSmileBoost, true, 'Expected gentle smile micro-expression');
  assert.equal(sawCatSlowBlink, true, 'Expected slow affectionate cat blink');
  assert.equal(sawInterrupt, true, 'Expected occasional cat keyboard interrupt');
  assert.equal(sawInterruptPet, true, 'Expected Geetha to pet cat during interrupt');
  assert.equal(sawSyncStretchRequest, true, 'Expected staggered synchronized cat stretch request');
});

test('cat mouse curiosity clearance, AirPods Max adjustment reach, chin rest IK, and spontaneous Geetha personality moments', () => {
  // 1. Bezier path from Spot 0 around coffee mug (-0.42, -0.94) to mouse inspection point stays collision-free
  const mugX = -0.42;
  const mugZ = -0.94;
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const off = evaluateMouseCuriosityPath(t);
    const wx = CAT_SPOT0_WORLD.x + off.x;
    const wz = CAT_SPOT0_WORLD.z + off.z;
    const distToMug = Math.hypot(wx - mugX, wz - mugZ);
    // Allow Spot 0 starting edge (t=0 is ~0.11m away from mug) while curving wider around mug body
    if (t >= 0.2 && t <= 0.85) {
      assert.ok(distToMug >= 0.14, `Path brushed coffee mug at t=${t}: dist=${distToMug}`);
    }
    assert.ok(wx >= -0.78, `Cat path too close to keyboard edge: x=${wx}`);
    assert.ok(wz >= -1.55 && wz <= -0.72, `Cat path outside safe desk Z bounds: z=${wz}`);
  }
  const endOff = evaluateMouseCuriosityPath(1);
  const endX = CAT_SPOT0_WORLD.x + endOff.x;
  const endZ = CAT_SPOT0_WORLD.z + endOff.z;
  const distToMouse = Math.hypot(endX - MOUSE_WORLD_POS.x, endZ - MOUSE_WORLD_POS.z);
  assert.ok(distToMouse >= 0.34 && distToMouse <= 0.45, `Unexpected mouse sniff distance: ${distToMouse}`);

  // 2. Anatomical 2-bone IK reach checks for Apple AirPods Max ear-cup adjust and chin rest
  const shoulderRightPersonLocal = {
    x: SHOULDER_RIGHT_TORSO.x,
    y: SHOULDER_RIGHT_TORSO.y + 0.05,
    z: SHOULDER_RIGHT_TORSO.z,
  };
  const hpIK = solveTwoBoneArmIK(
    shoulderRightPersonLocal,
    RIGHT_EAR_CUP_LOCAL,
    { x: 0.92, y: -0.25, z: -0.18 }
  );
  assert.equal(hpIK.clamped, false, 'Right ear cup should be naturally reachable');

  const chinIK = solveTwoBoneArmIK(
    shoulderRightPersonLocal,
    CHIN_REST_RIGHT_LOCAL,
    { x: 0.34, y: -0.58, z: -0.74 }
  );
  assert.equal(chinIK.clamped, false, 'Chin rest should be naturally reachable');
  assert.ok(chinIK.elbow.y >= 0.175, `Chin-rest elbow clipped below desk: y=${chinIK.elbow.y}`);

  // 3. Long simulation confirms all new personality quirks and mouse curiosity fire cleanly with strict mutual exclusion
  const spot0Cat = {
    spot: 0 as const,
    phase: 'sleeping',
    headWorldPos: { x: -0.38, y: 1.34, z: -0.78 },
    backWorldPos: { x: -0.38, y: 1.31, z: -0.88 },
  };
  let st = createInitialPersonState(202612);
  let sawFocusLean = false;
  let sawHeadTilt = false;
  let sawChinRest = false;
  let sawHeadphoneAdjust = false;
  let sawMouseCuriosity = false;
  let sawSniff = false;
  let sawMouseTilt = false;
  let sawPawTap = false;
  let elapsed = 0;

  for (let i = 0; i < 8000; i++) {
    const dt = 0.05;
    elapsed += dt;
    const res = stepPersonBehavior(st, dt, elapsed, spot0Cat, false);
    st = res.state;
    const p = res.pose;

    if (
      p.phase === 'focus_lean' ||
      p.phase === 'head_tilt_read' ||
      p.phase === 'chin_rest' ||
      p.phase === 'adjust_headphones' ||
      p.phase === 'cat_curious_mouse'
    ) {
      assert.equal(p.pettingContact, false, `Unexpected pettingContact during ${p.phase}`);
    }

    if (p.phase === 'focus_lean') sawFocusLean = true;
    if (p.phase === 'head_tilt_read') sawHeadTilt = true;
    if (p.phase === 'chin_rest') sawChinRest = true;
    if (p.phase === 'adjust_headphones' && p.headphoneAdjustAmount > 0.4) sawHeadphoneAdjust = true;
    if (p.phase === 'cat_curious_mouse' && p.interruptOffset.mode === 'mouse_curiosity') {
      sawMouseCuriosity = true;
      if (p.interruptOffset.sniffAmount > 0.3) sawSniff = true;
      if (Math.abs(p.interruptOffset.headTiltAmount) > 0.3) sawMouseTilt = true;
      if (p.interruptOffset.pawTapAmount > 0.3) sawPawTap = true;
    }
  }

  assert.equal(sawFocusLean, true, 'Expected focus lean toward monitor');
  assert.equal(sawHeadTilt, true, 'Expected head tilt while reading');
  assert.equal(sawChinRest, true, 'Expected chin/cheek resting on hand');
  assert.equal(sawHeadphoneAdjust, true, 'Expected subtle AirPods Max ear-cup adjustment');
  assert.equal(sawMouseCuriosity, true, 'Expected cat to curiously investigate the computer mouse');
  assert.equal(sawSniff, true, 'Expected cat mouse sniffing');
  assert.equal(sawMouseTilt, true, 'Expected curious cat head tilt at mouse');
  assert.equal(sawPawTap, true, 'Expected gentle paw tap near mouse');

  // 4. Reduced motion keeps headphones settled & mouse curiosity inactive
  const rm = stepPersonBehavior(createInitialPersonState(), 0.05, 5.0, spot0Cat, true);
  assert.equal(rm.pose.headphoneAdjustAmount, 0);
  assert.equal(rm.pose.interruptOffset.mode, 'none');
});

test('bilateral AirPods Max ear-cup adjustment: reachable left/right IK, head-tracked contact, cradling wrist orientation, and asymmetric irregular frequency', () => {
  const shoulderLeftPerson = {
    x: SHOULDER_LEFT_TORSO.x,
    y: SHOULDER_LEFT_TORSO.y + 0.05,
    z: SHOULDER_LEFT_TORSO.z,
  };
  const shoulderRightPerson = {
    x: SHOULDER_RIGHT_TORSO.x,
    y: SHOULDER_RIGHT_TORSO.y + 0.05,
    z: SHOULDER_RIGHT_TORSO.z,
  };

  // 1. Both ear cups are comfortably reachable with natural elbow bend & desk clearance
  const rightIK = solveTwoBoneArmIK(
    shoulderRightPerson,
    RIGHT_EAR_CUP_LOCAL,
    { x: 0.92, y: -0.22, z: -0.22 }
  );
  const leftIK = solveTwoBoneArmIK(
    shoulderLeftPerson,
    LEFT_EAR_CUP_LOCAL,
    { x: -0.92, y: -0.22, z: -0.22 }
  );
  assert.equal(rightIK.clamped, false, 'Right ear cup must be reachable without clamping');
  assert.equal(leftIK.clamped, false, 'Left ear cup must be reachable without clamping');
  assert.ok(rightIK.elbow.y >= 0.2, `Right elbow too low near desk: ${rightIK.elbow.y}`);
  assert.ok(leftIK.elbow.y >= 0.2, `Left elbow too low near desk: ${leftIK.elbow.y}`);
  assert.ok(
    Math.abs(rightIK.hand.x + leftIK.hand.x) < 1e-4,
    'Left/right reach positions should mirror cleanly'
  );

  // 2. computeEarCupHandTarget tracks head pitch/yaw/roll cleanly
  const tiltedRight = computeEarCupHandTarget(1, 0.02, -0.068, -0.082);
  const tiltedLeft = computeEarCupHandTarget(-1, 0.02, 0.068, 0.082);
  assert.ok(tiltedRight.y < RIGHT_EAR_CUP_LOCAL.y, 'Right head roll should lower right ear cup');
  assert.ok(tiltedLeft.y < LEFT_EAR_CUP_LOCAL.y, 'Left head roll should lower left ear cup');

  // 3. Direct forced right/left adjustment cycles confirm close hand-to-cup contact, proper cradling wrist rotation & typing pause
  const cpuCat = {
    spot: 3 as const,
    phase: 'sleeping',
    headWorldPos: { x: 0.1, y: 2.18, z: -1.42 },
    backWorldPos: { x: 0.1, y: 2.15, z: -1.48 },
  };
  for (const side of [1, -1] as const) {
    let st = createInitialPersonState(9001 + side);
    st.phase = 'adjust_headphones';
    st.headphoneAdjustSide = side;
    st.phaseElapsed = 0;
    st.phaseDuration = 4.2;
    let minCupDist = Infinity;
    let maxWristPitch = 0;
    let peakWristRollAbs = 0;
    let sawExpectedRollSign = false;

    for (let i = 0; i < 120; i++) {
      const res = stepPersonBehavior(st, 0.05, i * 0.05, cpuCat, false);
      st = res.state;
      const p = res.pose;
      if (p.phase === 'adjust_headphones') {
        assert.equal(st.typingBurstActive, false, 'Typing must pause during headphone adjustment');
        assert.equal(p.pettingContact, false, 'Must not pet cat during headphone adjustment');
        const hand = side > 0 ? p.rightHandTarget : p.leftHandTarget;
        const cup = computeEarCupHandTarget(
          side,
          p.headPitch,
          p.headYaw,
          p.headRoll,
          0.05 + p.breathY
        );
        const d = distance3(hand, cup);
        if (d < minCupDist) minCupDist = d;
        const wp = side > 0 ? p.rightWristPitch : p.leftWristPitch;
        const wr = side > 0 ? p.rightWristRoll : p.leftWristRoll;
        if (wp > maxWristPitch) maxWristPitch = wp;
        if (Math.abs(wr) > peakWristRollAbs) peakWristRollAbs = Math.abs(wr);
        if (side > 0 ? wr < -1.0 : wr > 1.0) sawExpectedRollSign = true;
      }
    }

    assert.ok(minCupDist < 0.04, `Side ${side} hand failed to reach ear cup closely: dist=${minCupDist}`);
    assert.ok(maxWristPitch > 1.05, `Side ${side} wrist did not rotate fingers upward: pitch=${maxWristPitch}`);
    assert.ok(peakWristRollAbs > 1.1 && sawExpectedRollSign, `Side ${side} palm did not turn inward toward ear cup`);
    // Hand returns near keyboard resting pose once lowered
    const endHand = side > 0 ? st.smoothRightHand : st.smoothLeftHand;
    const restHand = side > 0 ? KEYBOARD_HAND_RIGHT_LOCAL : KEYBOARD_HAND_LEFT_LOCAL;
    assert.ok(distance3(endHand, restHand) < 0.05, `Side ${side} hand did not return cleanly to keyboard`);
  }

  // 4. Long autonomous simulation confirms right ear cup adjusts more often than left, with irregular cooldowns
  let longState = createInitialPersonState(202619);
  for (let i = 0; i < 36000; i++) {
    const res = stepPersonBehavior(longState, 0.05, i * 0.05, cpuCat, false);
    longState = res.state;
  }
  assert.ok(longState.totalHeadphoneAdjusts >= 8, `Expected multiple adjusts, got ${longState.totalHeadphoneAdjusts}`);
  assert.ok(longState.totalHeadphoneAdjustsRight > 0, 'Expected right ear cup adjustments');
  assert.ok(longState.totalHeadphoneAdjustsLeft > 0, 'Expected occasional left ear cup adjustments');
  assert.ok(
    longState.totalHeadphoneAdjustsRight > longState.totalHeadphoneAdjustsLeft,
    `Expected right adjusts (${longState.totalHeadphoneAdjustsRight}) > left (${longState.totalHeadphoneAdjustsLeft})`
  );
  assert.ok(
    longState.nextHeadphoneAdjustCooldown >= 30 && longState.nextHeadphoneAdjustCooldown <= 62,
    `Unexpected irregular cooldown: ${longState.nextHeadphoneAdjustCooldown}`
  );
});

test('responsive camera framing pulls back smoothly across desktop/tablet/mobile and lighting presets maintain luxury contrast restraint', () => {
  const desktop = computeResponsiveCameraFrame(1440 / 900);
  const tablet = computeResponsiveCameraFrame(768 / 1024);
  const mobile = computeResponsiveCameraFrame(390 / 844);

  const dist = (p: [number, number, number]) => Math.hypot(p[0], p[1], p[2]);
  assert.ok(mobile.fov > tablet.fov && tablet.fov > desktop.fov, 'FOV should widen gracefully on narrower screens');
  assert.ok(dist(mobile.position) > dist(tablet.position) && dist(tablet.position) > dist(desktop.position), 'Camera should pull back progressively on portrait screens');
  assert.ok(mobile.maxDistance >= 16 && desktop.maxDistance >= 12, 'Max zoom distance should remain generous');
  // Invalid/zero aspect gracefully falls back to desktop framing
  assert.deepEqual(computeResponsiveCameraFrame(0), desktop);

  // Lighting restraint checks: no blown-out lamp hot-spots, clear moonlight/ambient floor
  assert.ok(NIGHT_LIGHTING_PRESET.lampLightIntensity <= 3.1, 'Night lamp intensity should avoid wall blowout');
  assert.ok(NIGHT_LIGHTING_PRESET.hemiIntensity >= 0.22, 'Night hemisphere fill should preserve bookcase detail');
  assert.ok(NIGHT_LIGHTING_PRESET.pinkNeonEmissiveIntensity <= 1.25, 'Neon emissive should stay restrained');
  assert.equal(DAY_LIGHTING_PRESET.lampLightIntensity, 0, 'Day mode desk lamp stays OFF');
  assert.ok(EVENING_LIGHTING_PRESET.lampLightIntensity > 1 && EVENING_LIGHTING_PRESET.lampLightIntensity < NIGHT_LIGHTING_PRESET.lampLightIntensity);
});



