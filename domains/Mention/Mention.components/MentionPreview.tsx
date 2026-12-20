import { Tweet } from 'react-tweet';
import { ScrollArea } from '@mantine/core';
import { PostThread } from 'react-bluesky-embed';
import { FacebookEmbed } from 'react-social-media-embed';

import { assertNever } from '@app/utils/assertNever';
import { Mention, MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

const parseAtUri = (
  uri: string
): {
  did: string;
  rkey: string;
} => {
  try {
    // Match the AT URI pattern
    const match = uri.match(/at:\/\/(did:[^/]+)\/[^/]+\/([^/]+)/);

    if (!match) {
      return { did: '', rkey: '' };
    }

    return {
      did: match[1],
      rkey: match[2],
    };
  } catch (error) {
    return { did: '', rkey: '' };
  }
};

export const MentionPreview = ({
  platform,
  mention,
}: {
  platform: MentionPlatform;
  mention: Mention;
}) => {
  switch (platform) {
    case 'x':
      const id = mention.url.split('/').pop();
      const isProfile = !id || !mention.url.includes('status');
      if (isProfile) return null;

      return (
        <ScrollArea h={300} w={520} p={0}>
          <div data-theme="dark">
            <Tweet id={id} />
          </div>
        </ScrollArea>
      );

    case 'facebook':
      return (
        <ScrollArea h={300} w={520} p={0}>
          <FacebookEmbed url={mention.url} />
        </ScrollArea>
      );

    case 'bsky': {
      const { did, rkey } = parseAtUri(mention.id);

      if (!did || !rkey) {
        return null;
      }

      return (
        <ScrollArea h={300} w={520} p={0}>
          <PostThread
            params={{
              did,
              rkey,
            }}
            theme="dark"
            config={{
              depth: 1,
            }}
          />
        </ScrollArea>
      );
    }

    case 'tiktok':
    case 'reddit':
    case 'threads':
    case 'linkedin':
    case 'instagram':
    case 'youtube':
      return null;

    default:
      return assertNever(platform);
  }
};
