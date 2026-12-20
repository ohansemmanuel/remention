import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import {
  platforms,
  LEGACY_DEFAULT_ENABLED_PLATFORMS,
} from '@app/domains/Mention/Mention.constants/platforms';
import { Workspace } from '../Workspace.types/Workspace';
import { WorkspaceDTO } from '../Workspace.types/WorkspaceDTO';
import { resolveWorkspaceSubscription } from './resolveWorkspaceSubscription';

const ALL_MENTION_PLATFORMS: string[] = platforms
  .map((p) => p.type)
  .filter((p) => p !== 'tiktok' && p !== 'instagram');

/**
 * For legacy users (disabledPlatforms === undefined): disable everything
 * outside DEFAULT_ENABLED_PLATFORMS.
 */
const LEGACY_DISABLED_PLATFORMS: MentionPlatform[] = ALL_MENTION_PLATFORMS.filter(
  (p) => !(LEGACY_DEFAULT_ENABLED_PLATFORMS as readonly string[]).includes(p)
) as MentionPlatform[];

/**
 * Platforms that existed before we started saving `knownPlatforms`.
 * Used as a fallback for users who saved preferences before this field existed
 * so that future platforms still default to disabled for them.
 */
const PRE_KNOWN_PLATFORMS_SNAPSHOT: string[] = [
  'reddit',
  'bsky',
  'x',
  'linkedin',
  'facebook',
  'threads',
  'youtube',
];

/**
 * Determines which platforms should be disabled for a workspace.
 *
 * Three user states:
 * 1. Legacy user (never saved preferences) — `disabledPlatforms` is undefined.
 *    → Only LEGACY_DEFAULT_ENABLED_PLATFORMS are on; everything else is off.
 *
 * 2. Pre-knownPlatforms user (saved preferences before we started tracking
 *    `knownPlatforms`) — `disabledPlatforms` is set, `knownPlatforms` is not.
 *    → Falls back to PRE_KNOWN_PLATFORMS_SNAPSHOT. Any platform added after
 *      that snapshot is treated as new and auto-disabled.
 *
 * 3. Post-knownPlatforms user (saved after this feature shipped) — both fields
 *    are set. Any platform not in their `knownPlatforms` is new and auto-disabled.
 */
function resolveDisabledPlatforms(dto: WorkspaceDTO): MentionPlatform[] {
  // Legacy: never chose platforms → apply default set
  if (dto.disabledPlatforms === undefined) {
    return LEGACY_DISABLED_PLATFORMS;
  }

  // Platforms the user was aware of when they last saved
  const known = dto.knownPlatforms ?? PRE_KNOWN_PLATFORMS_SNAPSHOT;

  // Platforms that exist now but didn't when the user last saved
  const newPlatforms = ALL_MENTION_PLATFORMS.filter((p) => !known.includes(p));

  if (newPlatforms.length === 0) return dto.disabledPlatforms;

  // Merge: keep user's explicit choices + disable anything they haven't seen yet
  return [...dto.disabledPlatforms, ...newPlatforms] as MentionPlatform[];
}

export const mapWorkspaceDTOToWorkspace = (dto: WorkspaceDTO): Workspace => ({
  ...dto,
  subscription: resolveWorkspaceSubscription(dto.subscription),
  disabledPlatforms: resolveDisabledPlatforms(dto),
  createdAt: dto.createdAt.toMillis(),
  updatedAt: dto.updatedAt.toMillis(),
});
