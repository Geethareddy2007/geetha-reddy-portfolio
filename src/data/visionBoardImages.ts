/**
 * Client-only ES image imports for the Personal Vision Board so Vite bundles
 * all generated photos reliably in both dev and production builds.
 * Never import this file from server.ts or Node unit tests.
 */
import visionCareerImg from '../assets/images/vision_career_1797695975349.jpg';
import visionEducationImg from '../assets/images/vision_education_1797695974854.jpg';
import visionLifestyleImg from '../assets/images/vision_lifestyle_1797695977168.jpg';
import visionParisImg from '../assets/images/vision_paris_1797695974485.jpg';
import visionAuroraImg from '../assets/images/vision_aurora_1797695976322.jpg';
import visionMakerImg from '../assets/images/vision_maker_1797695978061.jpg';
import type { VisionImageKey } from './visionBoard';

export const VISION_BOARD_IMAGES: Record<VisionImageKey, string> = {
  career: visionCareerImg,
  education: visionEducationImg,
  lifestyle: visionLifestyleImg,
  paris: visionParisImg,
  aurora: visionAuroraImg,
  maker: visionMakerImg,
};
