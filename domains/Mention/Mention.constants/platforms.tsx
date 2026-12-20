import { BrandReddit, BrandLinkedin, BrandYoutube } from 'tabler-icons-react';
import {
  IconButterfly,
  IconBrandThreads,
  IconBrandTiktok,
  IconBrandFacebook,
  IconBrandInstagram,
} from '@tabler/icons-react';

export const platformColors = {
  x: '#1DA1F2',
  bsky: '#1d81dd',
  tiktok: '#ff0050',
  reddit: '#FF4500',
  threads: '#000000',
  linkedin: '#0077B5',
  facebook: '#1877F2',
  instagram: '#E4405F',
  youtube: '#FF0000',
} as const;

const BrandX = ({
  size = 14,
  color = 'currentColor',
  className,
}: {
  size?: number;
  color?: string;
  className?: string;
}) => (
  <svg
    width={size}
    height={size}
    fill={color}
    className={className}
    viewBox="0 0 300 271"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="m236 0h46l-101 115 118 156h-92.6l-72.5-94.8-83 94.8h-46l107-123-113-148h94.9l65.5 86.6zm-16.1 244h25.5l-165-218h-27.4z" />
  </svg>
);

/**
 * Platforms enabled by default for legacy users who never explicitly chose
 * (i.e. disabledPlatforms is undefined in Firestore). Only used as a
 * fallback — onboarded users rely on `knownPlatforms` to detect new additions.
 */
export const LEGACY_DEFAULT_ENABLED_PLATFORMS = [
  'reddit',
  'bsky',
  'x',
  'linkedin',
  'facebook',
  'threads',
] as const;

export const platforms = [
  {
    type: 'reddit',
    name: 'Reddit',
    domain: 'reddit.com',
    icon: BrandReddit,
    brandColor: platformColors.reddit,
  },
  {
    type: 'bsky',
    name: 'Bluesky',
    domain: 'bsky.app',
    icon: IconButterfly,
    brandColor: platformColors.bsky,
  },
  {
    type: 'x',
    name: 'X',
    domain: 'x.com',
    icon: BrandX,
    brandColor: platformColors.x,
  },
  {
    type: 'linkedin',
    name: 'LinkedIn',
    icon: BrandLinkedin,
    domain: 'linkedin.com',
    brandColor: platformColors.linkedin,
  },
  {
    type: 'facebook',
    brandColor: platformColors.facebook,
    name: 'Facebook',
    domain: 'facebook.com',
    icon: IconBrandFacebook,
  },
  {
    type: 'threads',
    name: 'Threads',
    domain: 'threads.net',
    icon: IconBrandThreads,
    brandColor: platformColors.threads,
  },
  {
    type: 'tiktok',
    name: 'TikTok',
    domain: 'tiktok.com',
    icon: IconBrandTiktok,
    brandColor: platformColors.tiktok,
  },
  {
    type: 'instagram',
    name: 'Instagram',
    domain: 'instagram.com',
    icon: IconBrandInstagram,
    brandColor: platformColors.instagram,
  },
  {
    type: 'youtube',
    name: 'YouTube',
    domain: 'youtube.com',
    icon: BrandYoutube,
    brandColor: platformColors.youtube,
  },
] as const;
