import React from 'react';
import { useDisclosure } from '@mantine/hooks';
import {
  rem,
  Box,
  Menu,
  Text,
  Group,
  Badge,
  Space,
  Switch,
  Tooltip,
  Divider,
  ActionIcon,
} from '@mantine/core';
import { IconSocial, IconStar, IconTag } from '@tabler/icons-react';

import { capitalize } from '@app/ui-lib/utils/capitalize';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

import { Radio } from '@app/ui-lib/components/Radio';
import { Checkbox } from '@app/ui-lib/components/Checkbox';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import {
  SUPPORTED_MENTION_DETECTION_SOCIAL_INTEGRATIONS,
  SUPPORTED_DIRECT_POSTING_SOCIAL_INTEGRATIONS,
} from '@app/domains/Social/constants';
import { SupportedMentionDetectionSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { NodeToolbarContainer } from '../../NodeToolbarContainer';
import { getNodeDropdownSharedStyles } from '../../../Automation.utils/getNodeDropdownSharedStyles';

import { DeleteNode } from '../../DeleteNode';
import { KeywordMentionsTriggerData, Relevance, RelevanceSelection } from './types';

type Props = {
  id: string;
  show: boolean;
  selected: boolean;
  keywords: Keyword[];
  data: KeywordMentionsTriggerData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: KeywordMentionsTriggerData) => void;
};

const relevanceOptions = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const platforms: { value: SupportedMentionDetectionSocialIntegration; label: string }[] =
  SUPPORTED_MENTION_DETECTION_SOCIAL_INTEGRATIONS.map((platform) => ({
    value: platform,
    label: capitalize(platform),
  }));

const normalizeRelevanceToArray = (relevance: RelevanceSelection): Relevance[] => {
  if (Array.isArray(relevance)) {
    return relevance;
  }

  return [relevance];
};

const getSelectedRelevanceArray = (relevance: RelevanceSelection): Relevance[] =>
  normalizeRelevanceToArray(relevance);

export const KeywordMentionsTriggerNodeMenu = ({
  id,
  show,
  data,
  selected,
  keywords,
  updateNodeData,
  deleteNode,
}: Props) => {
  const [keywordMenuOpened, keywordMenuHandlers] = useDisclosure(false);
  const [platformMenuOpened, platformMenuHandlers] = useDisclosure(false);
  const [relevanceMenuOpened, relevanceMenuHandlers] = useDisclosure(false);

  const selectedRelevanceArray = getSelectedRelevanceArray(data.relevance);

  const handlePlatformToggle = (platform: SupportedMentionDetectionSocialIntegration) => {
    const newActivePlatforms = data.activePlatforms.includes(platform)
      ? data.activePlatforms.filter((p) => p !== platform)
      : [...data.activePlatforms, platform];

    updateNodeData(id, { ...data, activePlatforms: newActivePlatforms });
  };

  const handleKeywordChange = (newKeyword: KeywordId) => {
    updateNodeData(id, { ...data, keyword: newKeyword });
  };

  const handleRelevanceToggle = (relevance: Relevance) => {
    const currentSelection = getSelectedRelevanceArray(data.relevance);

    const newSelection = currentSelection.includes(relevance)
      ? currentSelection.filter((r: Relevance) => r !== relevance)
      : [...currentSelection, relevance];

    updateNodeData(id, { ...data, relevance: newSelection });
  };

  const toggleSelectAllPlatforms = () => {
    updateNodeData(id, {
      ...data,
      activePlatforms:
        data.activePlatforms.length === platforms.length
          ? []
          : platforms.map((platform) => platform.value),
    });
  };

  return (
    <NodeToolbarContainer show={show} selected={selected}>
      {/* Platform Menu */}
      <Menu
        shadow="md"
        width={280}
        position="bottom-start"
        opened={platformMenuOpened}
        onChange={platformMenuHandlers.toggle}
      >
        <Tooltip
          label="Platforms"
          position="top"
          color="dark.7"
          styles={{
            tooltip: {
              fontSize: 10,
            },
          }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              onMouseEnter={() => {
                if (relevanceMenuOpened) {
                  relevanceMenuHandlers.close();
                }
                if (keywordMenuOpened) {
                  keywordMenuHandlers.close();
                }
              }}
            >
              <IconSocial size={rem(16)} />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (platformMenuHandlers) {
              platformMenuHandlers.close();
            }
          }}
        >
          <Group>
            <Menu.Label>Platforms</Menu.Label>

            <TextButton size="xs" ml="auto" onClick={() => toggleSelectAllPlatforms()}>
              {data.activePlatforms.length === platforms.length ? 'Deselect all' : 'Select all'}
            </TextButton>
          </Group>

          {platforms.map((platform) => {
            return (
              <Menu.Item
                key={platform.value}
                icon={<PlatformAvatar platform={platform.value as any} size="xs" />}
                rightSection={
                  <Group spacing="sm" noWrap>
                    <Switch
                      checked={data.activePlatforms.includes(platform.value)}
                      onChange={() => handlePlatformToggle(platform.value)}
                      size="xs"
                    />
                  </Group>
                }
              >
                {platform.label}
              </Menu.Item>
            );
          })}

          <Space h="sm" />

          <Divider my={4} />

          <Box py={4}>
            <Text size="xs" color="dimmed" align="center">
              More platforms coming soon
            </Text>
          </Box>
        </Menu.Dropdown>
      </Menu>

      {/* Relevancy Menu */}
      <Menu
        shadow="md"
        width={180}
        position="bottom-start"
        opened={relevanceMenuOpened}
        onChange={relevanceMenuHandlers.toggle}
      >
        <Tooltip
          label="Relevance"
          position="top"
          color="dark.7"
          styles={{ tooltip: { fontSize: 10 } }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              onMouseEnter={() => {
                if (platformMenuOpened) {
                  platformMenuHandlers.close();
                }
                if (keywordMenuOpened) {
                  keywordMenuHandlers.close();
                }
              }}
            >
              <IconStar size={rem(16)} />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (relevanceMenuHandlers) {
              relevanceMenuHandlers.close();
            }
          }}
        >
          <Menu.Label>Relevance</Menu.Label>
          {relevanceOptions.map((option) => (
            <Checkbox
              key={option.value}
              label={option.label}
              checked={selectedRelevanceArray.includes(option.value as Relevance)}
              onChange={() => handleRelevanceToggle(option.value as Relevance)}
            />
          ))}
        </Menu.Dropdown>
      </Menu>

      {/* Keyword Menu */}
      <Menu
        shadow="md"
        width={180}
        position="bottom-start"
        opened={keywordMenuOpened}
        onChange={keywordMenuHandlers.toggle}
      >
        <Tooltip
          label="Keyword"
          position="top"
          color="dark.7"
          styles={{ tooltip: { fontSize: 10 } }}
        >
          <Menu.Target>
            <ActionIcon
              radius="xl"
              onMouseEnter={() => {
                if (relevanceMenuOpened) {
                  relevanceMenuHandlers.close();
                }
                if (platformMenuOpened) {
                  platformMenuHandlers.close();
                }
              }}
            >
              <IconTag size={rem(16)} />
            </ActionIcon>
          </Menu.Target>
        </Tooltip>

        <Menu.Dropdown
          sx={getNodeDropdownSharedStyles}
          onMouseLeave={() => {
            if (keywordMenuHandlers) {
              keywordMenuHandlers.close();
            }
          }}
        >
          <Menu.Label>Keywords</Menu.Label>
          <Radio.Group
            value={data.keyword || ''}
            onChange={(value: KeywordId) => {
              handleKeywordChange(value);
              keywordMenuHandlers.close();
            }}
          >
            {keywords.map((keyword) => (
              <Radio value={keyword.id} label={keyword.value} key={keyword.id} />
            ))}
          </Radio.Group>
        </Menu.Dropdown>
      </Menu>

      <Divider variant="solid" orientation="vertical" size="xs" />

      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};
