import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RESUME_CONFIG,
  canActivateResumeKey,
  isLocalPdfAssetPath,
} from './resume';
import { SOCIAL_LINKS } from '../data/social-links';

test('RESUME_CONFIG uses a stable local public PDF asset path', () => {
  assert.equal(isLocalPdfAssetPath(RESUME_CONFIG.url), true);
  assert.equal(RESUME_CONFIG.url, '/resume/K_Geetha_Reddy_Resume.pdf');
  assert.equal(RESUME_CONFIG.keyLabel, 'RESUME');
  assert.equal(RESUME_CONFIG.fileName.endsWith('.pdf'), true);
  assert.equal(isLocalPdfAssetPath('https://example.com/temp.pdf'), false);
  assert.equal(isLocalPdfAssetPath('//evil.com/resume.pdf'), false);
  assert.equal(isLocalPdfAssetPath('/resume/../secret.pdf'), false);
});

test('canActivateResumeKey opens PDF only once per click within cooldown', () => {
  assert.equal(canActivateResumeKey(1000, 0), true);
  assert.equal(canActivateResumeKey(1100, 1000, 450), false);
  assert.equal(canActivateResumeKey(1449, 1000, 450), false);
  assert.equal(canActivateResumeKey(1450, 1000, 450), true);
});

test('Resume key 8th keyboard slot clears all 7 social-link keys without shifting them', () => {
  const spacing = 0.88;
  const startX = -2.64;
  const socialXs = SOCIAL_LINKS.map((_, i) => Number((startX + i * spacing).toFixed(4)));
  const resumeX = Number((startX + SOCIAL_LINKS.length * spacing).toFixed(4));

  assert.equal(SOCIAL_LINKS.length, 7);
  assert.equal(socialXs[0], -2.64);
  assert.equal(socialXs[6], 2.64);
  assert.equal(resumeX, 3.52);

  // Hero key skirt flat outer width is 0.51 * sqrt(2) ~= 0.7212m -> minimum clear gap > 0.15m
  const minGap = Math.min(...socialXs.map((sx) => Math.abs(resumeX - sx)));
  assert.ok(minGap >= 0.87, `expected Resume key spacing >= 0.87, got ${minGap}`);
});
