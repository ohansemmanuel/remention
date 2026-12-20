import { Mention, MentionWithDataEnrichment, Nullable } from '../Mention.types/Mention';

type NormalizedAuthorDetails = Nullable<{
  handle: string;
  username: string;
  verified: boolean;
  followers: number;
  userTitle: string;
  profileId: string;
  profileUrl: string;
  accountType: string;
  displayName: string;
  bioDescription: string;
  profileImageUrl: string;
}>;

export const getMentionAuthorDetails = (
  mention: MentionWithDataEnrichment | Mention
): NormalizedAuthorDetails => {
  const defaultResult: NormalizedAuthorDetails = {
    handle: null,
    verified: null,
    username: null,
    followers: null,
    profileId: null,
    userTitle: null,
    profileUrl: null,
    displayName: null,
    accountType: null,
    bioDescription: null,
    profileImageUrl: null,
  };

  if (!('authorDetails' in mention) || !mention.authorDetails) {
    return defaultResult;
  }

  switch (mention.platform) {
    case 'x': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        username: details.username || null,
        verified: details.verified ?? null,
        followers: details.followers ?? null,
        profileUrl: details.profileUrl || null,
        profileImageUrl: details.profileImageUrl || null,
      };
    }

    case 'linkedin': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        userTitle: details.userTitle || null,
        followers: details.followers ?? null,
        profileUrl: details.profileUrl || null,
        accountType: details.accountType || null,
        profileImageUrl: details.profileImageUrl || null,
      };
    }

    case 'reddit': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        username: details.username || null,
        profileUrl: details.profileUrl || null,
        bioDescription: details.bioDescription || null,
      };
    }

    case 'facebook': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        username: details.username || null,
        verified: details.isVerified ?? null,
        profileId: details.profileId || null,
        profileUrl: details.profileUrl || null,
        profileImageUrl: details.profileImageUrl || null,
      };
    }

    case 'threads': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        verified: details.verified ?? null,
        profileUrl: details.profileUrl || null,
      };
    }

    case 'instagram': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        verified: details.verified ?? null,
        followers: details.followers ?? null,
        profileUrl: details.profileUrl || null,
      };
    }

    case 'tiktok': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        profileUrl: details.profileUrl || null,
        verified: details.verified ?? null,
        followers: details.followers ?? null,
      };
    }

    case 'bsky': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        handle: details.handle || null,
        profileUrl: details.profileUrl || null,
        displayName: details.displayName || null,
        profileImageUrl: details.avatar || null,
        verified: details.verified ?? null,
        followers: details.followersCount ?? null,
        bioDescription: details.description || null,
      };
    }

    case 'youtube': {
      const details = mention.authorDetails;

      return {
        ...defaultResult,
        username: details.username || null,
        handle: details.handle || null,
        verified: details.verified ?? null,
        followers: details.subscribers ?? null,
        profileUrl: details.channelUrl || details.profileUrl || null,
        profileImageUrl: details.avatarUrl || null,
      };
    }

    default:
      return defaultResult;
  }
};
