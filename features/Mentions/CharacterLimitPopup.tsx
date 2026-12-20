import { titleCase } from 'title-case';
import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Slider, Stack, Text, Space, Group, Box, Button } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

// Character limit ranges for different platforms
const PLATFORM_LIMITS = {
  x: { min: 280, max: 2800, options: [280, 2800] },
  linkedin: { min: 100, max: 3000, step: 100 },
  reddit: { min: 100, max: 10000, step: 100 },
  facebook: { min: 100, max: 5000, step: 100 },
  threads: { min: 100, max: 500, step: 50 },
  instagram: { min: 100, max: 2200, step: 100 },
  tiktok: { min: 100, max: 2200, step: 100 },
  youtube: { min: 100, max: 10000, step: 100 },
  bsky: { min: 100, max: 300, step: 50 },
} as const;

// Labels for different character lengths
const CHARACTER_LABELS = [
  { value: 0, label: 'Micro', icon: 'micro' },
  { value: 20, label: 'Succinct', icon: 'succinct' },
  { value: 40, label: 'Concise', icon: 'concise' },
  { value: 60, label: 'Detailed', icon: 'detailed' },
  { value: 80, label: 'Comprehensive', icon: 'comprehensive' },
  { value: 100, label: 'Essay', icon: 'essay' },
];

// SVG Icons for different character limit levels
const CharacterLimitIcons = {
  micro: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </svg>
  ),
  succinct: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="8" y="10" width="8" height="4" rx="2" fill="currentColor" />
    </svg>
  ),
  concise: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="9" width="12" height="6" rx="2" fill="currentColor" />
    </svg>
  ),
  detailed: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="8" width="16" height="8" rx="2" fill="currentColor" />
    </svg>
  ),
  comprehensive: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="6" width="18" height="12" rx="2" fill="currentColor" />
    </svg>
  ),
  essay: (
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="4" width="20" height="16" rx="2" fill="currentColor" />
    </svg>
  ),
};

type IconKey = keyof typeof CharacterLimitIcons;

type CharacterLimitPopupProps = {
  limit: number;
  isOpen: boolean;
  platform: MentionPlatform;

  onClose: () => void;
  onLimitSelect: (limit: number) => void;
};

const AnimatedIcon = ({ iconKey }: { iconKey: IconKey }) => (
  <motion.div
    key={iconKey}
    exit={{ scale: 0, rotate: 180 }}
    animate={{ scale: 1, rotate: 0 }}
    initial={{ scale: 0, rotate: -180 }}
    transition={{
      type: 'spring',
      stiffness: 260,
      damping: 20,
    }}
    style={{
      width: 60,
      height: 60,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {CharacterLimitIcons[iconKey]}
  </motion.div>
);

export const CharacterLimitPopup = ({
  isOpen,
  limit,
  onClose,
  platform,
  onLimitSelect,
}: CharacterLimitPopupProps) => {
  const [sliderValue, setSliderValue] = useState(50);
  const [characterCount, setCharacterCount] = useState(limit);
  const [currentIcon, setCurrentIcon] = useState<IconKey>('concise');

  const platformConfig = PLATFORM_LIMITS[platform] || PLATFORM_LIMITS.facebook;

  if (platform === 'x') {
    return (
      <Popup isOpen={isOpen} onClose={onClose} size="md">
        <Popup.Header>Character limit</Popup.Header>

        <ItemGroup>
          <Item
            variant="checkbox"
            checked={limit === 280}
            onClick={() => {
              onLimitSelect(280);
              onClose();
            }}
          >
            <Item.Avatar>
              <PlatformAvatar platform="x" />
            </Item.Avatar>
            <Item.Content>
              <Item.Title>Free</Item.Title>
              <Item.Description>280 characters</Item.Description>
            </Item.Content>
          </Item>

          <Item
            variant="checkbox"
            checked={limit !== 280}
            onClick={() => {
              onLimitSelect(2800);
              onClose();
            }}
          >
            <Item.Avatar>
              <PlatformAvatar platform="x" />
            </Item.Avatar>
            <Item.Content>
              <Item.Title>Basic+ and Premium+</Item.Title>
              <Item.Description>Up to 2,800 characters</Item.Description>
            </Item.Content>
          </Item>
        </ItemGroup>

        <Space h="xl" />
      </Popup>
    );
  }

  useEffect(() => {
    // Calculate character count based on slider value
    const range = platformConfig.max - platformConfig.min;
    const chars = Math.round(platformConfig.min + (range * sliderValue) / 100);
    setCharacterCount(chars);

    // Find the appropriate label and icon
    const labelIndex = Math.floor((sliderValue / 100) * (CHARACTER_LABELS.length - 1));
    const label = CHARACTER_LABELS[Math.min(labelIndex, CHARACTER_LABELS.length - 1)];
    setCurrentIcon(label.icon as IconKey);
  }, [sliderValue, platformConfig]);

  useEffect(() => {
    // Set initial slider value based on current limit
    const range = platformConfig.max - platformConfig.min;
    const percentage = ((limit - platformConfig.min) / range) * 100;
    setSliderValue(Math.round(percentage));
  }, [limit, platformConfig]);

  const getCurrentLabel = () => {
    const labelIndex = Math.floor((sliderValue / 100) * (CHARACTER_LABELS.length - 1));
    return CHARACTER_LABELS[Math.min(labelIndex, CHARACTER_LABELS.length - 1)].label;
  };

  const getReadableCharacterCount = (chars: number) => {
    // Approximate calculations
    const words = Math.round(chars / 5); // Average 5 chars per word
    const tweets = Math.ceil(chars / 280); // Standard tweet length

    if (chars <= 100) {
      return `${chars} chars`;
    } else if (chars <= 280) {
      return `${chars} chars (1 tweet)`;
    } else if (chars <= 560) {
      return `${chars} chars (${tweets} tweets)`;
    } else if (chars <= 1000) {
      return `~${words} words`;
    } else if (chars <= 2500) {
      const paragraphs = Math.round(chars / 500); // ~100 words per paragraph
      return `~${words} words (${paragraphs} paragraphs)`;
    } else {
      const minutes = Math.ceil(words / 200); // Average reading speed
      return `~${words} words (${minutes} min read)`;
    }
  };

  const handleSave = () => {
    onLimitSelect(characterCount);
    onClose();
  };

  return (
    <Popup isOpen={isOpen} onClose={onClose} size="md">
      <Popup.Header>Character limit</Popup.Header>
      <Popup.Description>
        Adjust the character limit for your {titleCase(platform)} reply
      </Popup.Description>

      <Popup.Body>
        <Stack spacing="xl" mt="lg">
          {/* Animated Icon */}
          <Group position="center">
            <Box
              sx={(theme) => ({
                color: theme.colors.pink[5],
                position: 'relative',
                height: 60,
                width: 60,
              })}
            >
              <AnimatePresence mode="wait">
                <AnimatedIcon iconKey={currentIcon} />
              </AnimatePresence>
            </Box>
          </Group>

          {/* Current Label and Character Count */}
          <Stack spacing="xs" align="center">
            <Text size="lg" weight={700}>
              {getCurrentLabel()}
            </Text>
            <Text size="sm" color="dimmed">
              {getReadableCharacterCount(characterCount)}
            </Text>
          </Stack>

          {/* Slider */}
          <Box px="md">
            <Slider
              value={sliderValue}
              onChange={setSliderValue}
              marks={[
                { value: 0, label: '' },
                { value: 25, label: '' },
                { value: 50, label: '' },
                { value: 75, label: '' },
                { value: 100, label: '' },
              ]}
              styles={(theme) => ({
                track: {
                  backgroundColor: theme.colors.dark[3],
                },
                bar: {
                  backgroundColor: theme.colors.pink[5],
                },
                thumb: {
                  backgroundColor: theme.colors.pink[5],
                  borderColor: theme.colors.pink[5],
                },
                markLabel: {
                  fontSize: theme.fontSizes.xs,
                  color: theme.colors.gray[6],
                },
              })}
            />
          </Box>

          {/* Save Button */}
          <Button onClick={handleSave} mt="xl">
            Save Character Limit
          </Button>
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
