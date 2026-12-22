import {
  Box,
  Text,
  rem,
  Menu,
  Stack,
  Group,
  Loader,
  Center,
  Paper,
  Tooltip,
  Skeleton,
  Container,
  ScrollArea,
  ActionIcon,
  Indicator,
  SegmentedControl,
  useMantineTheme,
} from '@mantine/core';
import { useDisclosure, useLocalStorage, useMediaQuery, useViewportSize } from '@mantine/hooks';
import axios from 'axios';
import { titleCase } from 'title-case';
import { getAuth } from 'firebase/auth';
import { useRouter } from 'next/router';
import { formatDistanceToNow } from 'date-fns';
import { DatePickerInput, DatePickerProps } from '@mantine/dates';
import React, { useCallback, useEffect, useState, useRef } from 'react';
import { InfoCircle, LockOpen, AdjustmentsHorizontal, Pencil } from 'tabler-icons-react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from 'react-query';

import { SUPPORT_EMAIL } from '@app/constants/app';
import { URL_PARAMS } from '@app/constants/routes';
import { CRISP_WEBSITE_ID } from '@app/constants/publicTokens';
import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { assertNever } from '@app/utils/assertNever';
import { IconInfoCircle } from '@tabler/icons-react';
import { capitalize } from '@app/ui-lib/utils/capitalize';
import { LOCAL_STORAGE_KEY } from '@app/constants/storage';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { ScrollFadeContainer } from '@app/ui-lib/components/ScrollFadeContainer';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';
import {
  Mention,
  EnrichedMention,
  MentionPlatform,
  MentionRelevance,
} from '@app/domains/Mention/Mention.types/Mention';
import { getLabels } from '@app/domains/Label/Label.api/getLabels';
import { markAsRead } from '@app/domains/Mention/Mention.api/markAsRead';
import { getMentions, getMentionsQueryKey } from '@app/domains/Mention/Mention.api/getMentions';
import { SubscriptionPlansPopup } from '@app/domains/Workspace/Workspace.components/SubscriptionPlansPopup';

import { QUERY_KEYS } from '@app/constants/queryKeys';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { InlineTextButton } from '@app/ui-lib/components/InlineTextButton';
import { ChatModel } from '@app/domains/Chat/Chat.types/ChatModel';
import { ChatTool } from '@app/domains/Chat/Chat.constants/chatInputTools';
import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';
import { CustomToneId } from '@app/domains/CustomTone/CustomTone.types/CustomToneId';
import { useProjectKeywords } from '@app/domains/Keyword/Keyword.hooks/useProjectKeywords';
import { ManageCustomTone } from '@app/domains/CustomTone/CustomTone.components/ManageCustomTone';
import { State as ManageCustomToneState } from '@app/domains/CustomTone/CustomTone.components/ManageCustomTone/types';

import { ManageLabels } from '@app/domains/Label/Label.components/ManageLabels';
import { platforms } from '../../domains/Mention/Mention.constants/platforms';

import { Msg, Tab } from './types';
import { MentionGroup } from './MentionGroup';
import { AiProviderErrorAlert } from './AiProviderErrorAlert';
import { MentionDetails } from './MentionDetails';
import { LoadingMentionQuestions } from './LoadingMentionQuestions';
import { MultiSelector } from './MultiSelector';
import { RelevanceSelector } from './RelevanceSelector';
import { DEFAULT_MENTIONS_FILTERS } from './constants';

type Props = {
  onMsg: (msg: Msg) => void;
  activeTab: Tab;
  projects: Project[];
  workspace: Workspace;
};

const HIDDEN_PLATFORMS: MentionPlatform[] = ['tiktok', 'instagram'];
const MENTION_LIMIT = 20;

const mapKeywordsToOptions = (keywords: Keyword[] | undefined) =>
  keywords?.map((keyword) => ({ value: keyword.id, label: titleCase(keyword.value) })) || [];

type HasActiveFiltersParams = {
  selectedKeywords: KeywordId[];
  selectedRatings: MentionRelevance['rating'][];
  relevance: 'latest' | 'most relevant';
  readStatus: 'all' | 'read' | 'unread';
  selectedLabels: string[];
  startDate: Date | null;
  endDate: Date | null;
};

type CachedMentionData =
  | {
      pageParams: unknown[];
      pages: {
        type: 'success';
        data: EnrichedMention[];
        hasNextPage: boolean;
        cursor: Record<string, unknown>;
      }[];
    }
  | undefined;

const hasActiveFilters = ({
  selectedKeywords,
  selectedRatings,
  relevance,
  readStatus,
  selectedLabels,
  startDate,
  endDate,
}: HasActiveFiltersParams) =>
  !(
    selectedKeywords === DEFAULT_MENTIONS_FILTERS.keywords &&
    selectedRatings === DEFAULT_MENTIONS_FILTERS.ratings &&
    relevance === DEFAULT_MENTIONS_FILTERS.relevance &&
    readStatus === DEFAULT_MENTIONS_FILTERS.readStatus &&
    selectedLabels.length === DEFAULT_MENTIONS_FILTERS.labels.length &&
    startDate === DEFAULT_MENTIONS_FILTERS.startDate &&
    endDate === DEFAULT_MENTIONS_FILTERS.endDate
  );

const updateMentionReadStatus = (
  oldData: CachedMentionData,
  mentionUrl: string
): CachedMentionData => {
  if (!oldData || !oldData.pages) return oldData;

  // Only clone the pages array since that's the only part that's mutated
  let newPages: typeof oldData.pages = JSON.parse(JSON.stringify(oldData.pages));

  // Update the mention in the pages array
  newPages = newPages.map((page) => {
    if (page.type !== 'success') return page;

    return {
      ...page,
      data: page.data.map((mention: EnrichedMention) =>
        mention.url === mentionUrl ? { ...mention, isRead: true } : mention
      ),
    };
  });

  return { ...oldData, pages: newPages };
};

const removeMentionFromCache = (
  oldData: CachedMentionData,
  mentionUrl: string
): CachedMentionData => {
  if (!oldData || !oldData.pages) return oldData;

  // Clone the pages array and filter out the mention
  const newPages: typeof oldData.pages = oldData.pages.map((page) => {
    if (page.type !== 'success') return page;

    return {
      ...page,
      data: page.data.filter((mention: EnrichedMention) => mention.url !== mentionUrl),
    };
  });

  return { ...oldData, pages: newPages };
};

export const MentionsDataLoader = ({ onMsg, activeTab, projects, workspace }: Props) => {
  const auth = getAuth();
  const router = useRouter();
  const theme = useMantineTheme();
  const { uid } = useLoggedInUser();
  const viewportSize = useViewportSize();

  const largeScreen = useMediaQuery('(min-width: 100em)');

  const [automaticReadMentionsEnabled] = useLocalStorage({
    key: LOCAL_STORAGE_KEY.automatic_read_mentions_enabled,
    defaultValue: true,
  });

  const [selectedKeywords, setSelectedKeywords] = useState<KeywordId[]>(
    DEFAULT_MENTIONS_FILTERS.keywords
  );

  const [relevance, setRelevance] = useState<'latest' | 'most relevant'>(
    DEFAULT_MENTIONS_FILTERS.relevance
  );

  const [selectedRatings, setSelectedRatings] = useState<MentionRelevance['rating'][]>(
    DEFAULT_MENTIONS_FILTERS.ratings
  );

  const [filterMenuOpened, setFilterMenuOpened] = useState(false);

  const [selectedLabels, setSelectedLabels] = useState<string[]>([]);

  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);

  const [activeMention, setActiveMention] = useState<Mention | null>(null);
  const [activeKeyword, setActiveKeyword] = useState<string | null>(null);
  const [isSubscriptionPlansPopupOpen, setIsSubscriptionPlansPopupOpen] = useState(false);

  const [drawerOpen, { close: closeDrawer, open: openDrawer }] = useDisclosure(false);
  const [manageLabelsOpen, { close: closeManageLabels, open: openManageLabels }] =
    useDisclosure(false);
  const [createCustomToneOpen, { close: closeCreateCustomTone, open: openCreateCustomTone }] =
    useDisclosure(false);

  const [showSelectableLabelManager, setShowSelectableLabelManager] = useState(false);

  const [justUpdatedKeywordId, setJustUpdatedKeywordId] = useState<KeywordId | null>(null);

  const [manageCustomToneInitialState, setManageCustomToneInitialState] = useState<
    ManageCustomToneState | undefined
  >(undefined);

  const projectSlug = router.query.project?.toString().toLowerCase();
  const activeProject = projects.find((p) => p.slug === projectSlug);

  // Per project: custom tones belong to one project
  const [selectedTone, setSelectedTone] = useLocalStorage<TonePreset | CustomToneId>({
    key: `${LOCAL_STORAGE_KEY.selected_reply_tone}:${activeProject?.id ?? ''}`,
    defaultValue: 'neutral',
  });
  const [characterLimit, setCharacterLimit] = useLocalStorage<number>({
    key: LOCAL_STORAGE_KEY.reply_character_limit,
    defaultValue: 1000,
  });
  const [selectedModel, setSelectedModel] = useLocalStorage<ChatModel>({
    key: LOCAL_STORAGE_KEY.selected_chat_model,
    defaultValue: 'max',
  });
  const [selectedTools, setSelectedTools] = useLocalStorage<ChatTool[]>({
    key: LOCAL_STORAGE_KEY.selected_chat_tools,
    defaultValue: ['sources', 'web_search'],
  });

  const [isLearnMorePopupOpen, setIsLearnMorePopupOpen] = useState(false);
  const [readStatus, setReadStatus] = useState<'all' | 'read' | 'unread'>('all');

  const handleMentionClick = useCallback((payload: { mention: Mention }) => {
    setActiveMention(payload.mention);
    setActiveKeyword(payload.mention.keyword);
    openDrawer();
  }, []);

  const projectKeywordsQuery = useProjectKeywords(activeProject);

  /**
   * State introduced to handle instruction updates
   * without triggering a page refresh to refetch new instructions
   */
  const [activeReplyInstruction, setActiveReplyInstruction] = useState(
    activeProject?.replyInstruction ?? null
  );

  if (!activeProject) {
    throw new Error('No active project found');
  }

  const labelsQuery = useQuery(
    [QUERY_KEYS.MENTION_LABELS, activeProject.id],
    () => getLabels({ projectId: activeProject.id }),
    {
      enabled: !!activeProject,
    }
  );

  const sendReplyEvent = useCallback(async () => {
    if (!activeMention || !activeKeyword) return;

    const payload = {
      userId: uid,
      platform: activeTab.type,
      postId: activeMention.url,
      workspaceId: workspace.id,
      projectId: activeProject.id,
      keywordMatched: activeKeyword,
      timestamp: new Date().toISOString(),
    };

    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      await axios.post('/api/tbp/replies_timeseries', payload, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch (error) {
      console.error('Failed to send reply event:', error);
    }
  }, [activeMention?.url, activeKeyword, workspace.id, activeProject.id, activeTab.type]);

  const query = useInfiniteQuery(
    getMentionsQueryKey([
      {
        projectId: activeProject.id,
        platform: activeTab.type,
        relevance,
        keywordIds: selectedKeywords.length > 0 ? selectedKeywords : undefined,
        limit: MENTION_LIMIT,
        ratings: selectedRatings,
        readStatus,
        labelIds: selectedLabels.length > 0 ? selectedLabels : undefined,
        startDate: dateRange[0] ? dateRange[0].toISOString() : undefined,
        endDate: dateRange[1] ? dateRange[1].toISOString() : undefined,
      },
    ]),
    ({ pageParam }) =>
      getMentions({
        projectId: activeProject.id,
        platform: activeTab.type,
        relevance,
        keywordIds: selectedKeywords.length > 0 ? selectedKeywords : undefined,
        limit: MENTION_LIMIT,
        cursor: pageParam,
        ratings: selectedRatings,
        readStatus,
        labelIds: selectedLabels.length > 0 ? selectedLabels : undefined,
        startDate: dateRange[0] ? dateRange[0].toISOString() : undefined,
        endDate: dateRange[1] ? dateRange[1].toISOString() : undefined,
      }),
    {
      enabled: !!activeProject,
      refetchOnWindowFocus: true,
      getNextPageParam: (lastPage) => {
        if (lastPage.type !== 'success') return undefined;
        if (!lastPage.hasNextPage) return undefined;
        return lastPage.cursor;
      },
      refetchInterval: (data) => {
        if (!data?.pages[0] || data.pages[0].type !== 'success') return false;

        const hasEmptyMentions = data.pages[0].data.length === 0;
        // Poll every 10 seconds if there are empty mentions, otherwise stop polling
        return hasEmptyMentions ? 10000 : false;
      },
    }
  );

  // Initialize filters from URL params (e.g., set keyword filter from `k`)
  useEffect(() => {
    const keywordParamKey = URL_PARAMS.mentions.keywordId;
    const rawKeywordParam = router.query[keywordParamKey];
    if (!rawKeywordParam) return;

    const keywordIdValue = Array.isArray(rawKeywordParam) ? rawKeywordParam[0] : rawKeywordParam;

    if (!keywordIdValue || typeof keywordIdValue !== 'string') return;

    // Basic guard to avoid setting obviously invalid values
    if (!keywordIdValue.startsWith('kwd_')) return;

    setJustUpdatedKeywordId(keywordIdValue as KeywordId);
    setSelectedKeywords([keywordIdValue as KeywordId]);

    const nextQuery = { ...router.query };
    delete nextQuery[keywordParamKey];
    router.replace({ query: nextQuery }, undefined, { shallow: true });
  }, []);

  const handleLearnMoreClick = () => {
    setIsLearnMorePopupOpen(true);
  };

  // Crisp chat when configured, otherwise the support email; hidden when neither is set
  const handleContactUsClick = () => {
    if (CRISP_WEBSITE_ID && typeof window !== 'undefined' && window.$crisp) {
      window.$crisp.push(['do', 'chat:open']);
      return;
    }

    if (SUPPORT_EMAIL) {
      window.location.href = `mailto:${SUPPORT_EMAIL}`;
    }
  };

  const hasSupportChannel = Boolean(CRISP_WEBSITE_ID || SUPPORT_EMAIL);

  // Add ref for intersection observer
  const loadMoreRef = useRef<HTMLDivElement>(null);

  // Add intersection observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry.isIntersecting && query.hasNextPage && !query.isFetchingNextPage) {
          query.fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [query.hasNextPage, query.isFetchingNextPage]);

  const queryClient = useQueryClient();

  const clearFilters = () => {
    setSelectedKeywords(DEFAULT_MENTIONS_FILTERS.keywords);
    setSelectedRatings(DEFAULT_MENTIONS_FILTERS.ratings);
    setRelevance(DEFAULT_MENTIONS_FILTERS.relevance);
    setReadStatus(DEFAULT_MENTIONS_FILTERS.readStatus);
    setSelectedLabels(DEFAULT_MENTIONS_FILTERS.labels);
    setDateRange([DEFAULT_MENTIONS_FILTERS.startDate, DEFAULT_MENTIONS_FILTERS.endDate]);
  };

  const { mutate: handleMarkAsRead, isLoading: isMarkingAsRead } = useMutation({
    mutationFn: markAsRead,
    onSuccess: (_, variables) => {
      /**
       * Update mentions cache for all queries (regardless of filter)
       */
      queryClient.setQueriesData<CachedMentionData>(
        getMentionsQueryKey([
          {
            projectId: activeProject.id,
            platform: activeTab.type,
            relevance,
            ratings: selectedRatings,
          },
        ]),
        (oldData: CachedMentionData) => updateMentionReadStatus(oldData, variables.url)
      );

      /**
       * Handle filter-specific optimistic updates
       * If user is viewing "unread" mentions, remove the newly read mention from cache
       */
      if (readStatus === 'unread') {
        queryClient.setQueriesData<CachedMentionData>(
          getMentionsQueryKey([
            {
              projectId: activeProject.id,
              platform: activeTab.type,
              relevance,
              keywordIds: selectedKeywords.length > 0 ? selectedKeywords : undefined,
              ratings: selectedRatings,
              readStatus: 'unread',
            },
          ]),
          (oldData: CachedMentionData) => removeMentionFromCache(oldData, variables.url)
        );

        // Also invalidate the unread query to ensure fresh data
        queryClient.invalidateQueries(
          getMentionsQueryKey([
            {
              projectId: activeProject.id,
              platform: activeTab.type,
              relevance,
              keywordIds: selectedKeywords.length > 0 ? selectedKeywords : undefined,
              ratings: selectedRatings,
              readStatus: 'unread',
            },
          ])
        );
      }
    },
    onError: () => {
      // Swallow error
    },
  });

  const markMentionAsRead = useCallback(
    async (mention: Mention) => {
      if (mention.isRead) return; // Already marked as read

      const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      if (!token) return;

      handleMarkAsRead({
        token,
        url: mention.url,
        projectId: activeProject.id,
        workspaceId: activeProject.workspaceId,
      });
    },
    [handleMarkAsRead, activeProject.id, activeProject.workspaceId, auth.currentUser]
  );

  const renderDay: DatePickerProps['renderDay'] = (date) => {
    const day = date.getDate();
    const isToday =
      date.getDate() === new Date().getDate() &&
      date.getMonth() === new Date().getMonth() &&
      date.getFullYear() === new Date().getFullYear();

    return (
      <Indicator size={6} color="red" offset={-2} disabled={!isToday}>
        <div>{day}</div>
      </Indicator>
    );
  };

  return (
    <>
      <Center>
        <ScrollArea scrollbarSize={7} scrollHideDelay={100} type="scroll">
          <Group spacing="xs" pb="sm" noWrap>
            <SegmentedControl
              size="sm"
              radius="xl"
              value={activeTab.type}
              transitionDuration={300}
              onChange={(v: Tab['type']) => {
                onMsg({ type: 'mentions_brand_tab_clicked', brand: v });
              }}
              transitionTimingFunction="linear"
              data={platforms
                .filter((tab) => !HIDDEN_PLATFORMS.includes(tab.type))
                .filter((tab) => !(workspace.disabledPlatforms || []).includes(tab.type))
                .map((tab) => {
                  const Icon = tab.icon;

                  return {
                    label: (
                      <Center w="100%" h="100%">
                        <Icon
                          size={tab.type === 'x' ? 14 : 16}
                          style={{
                            marginRight: 8,
                            color: activeTab.type === tab.type ? activeTab.brandColor : undefined,
                          }}
                        />
                        {tab.type === 'x' ? '' : capitalize(tab.name)}
                      </Center>
                    ),
                    value: tab.type,
                  };
                })}
              styles={{
                label: {
                  height: '100%',
                },
              }}
            />

            <Menu
              shadow="md"
              width={300}
              withinPortal
              opened={filterMenuOpened}
              onChange={(opened) => {
                if (opened) {
                  // Reset to avoid showing any related "just updated" UI
                  setJustUpdatedKeywordId(null);
                }

                setFilterMenuOpened(opened);
              }}
              transitionProps={{ transition: 'pop', duration: 300, timingFunction: 'ease' }}
            >
              <Menu.Target>
                <Indicator
                  size={8}
                  offset={4}
                  disabled={
                    !hasActiveFilters({
                      relevance,
                      readStatus,
                      selectedRatings,
                      selectedKeywords,
                      selectedLabels,
                      startDate: dateRange[0],
                      endDate: dateRange[1],
                    })
                  }
                >
                  <ActionIcon variant="filled" color="dark" aria-label="Toggle filters">
                    <AdjustmentsHorizontal
                      size={20}
                      strokeWidth={1.5}
                      color={theme.colors.gray[5]}
                    />
                  </ActionIcon>
                </Indicator>
              </Menu.Target>

              <Menu.Dropdown
                p="xs"
                sx={(t) => ({ background: t.colors.dark[7], border: 0, minWidth: rem(150) })}
              >
                <Menu.Label mt="sm">Display Mentions</Menu.Label>
                <SegmentedControl
                  size="xs"
                  value={readStatus}
                  onChange={(v) => setReadStatus(v as 'all' | 'read' | 'unread')}
                  data={[
                    { label: 'All', value: 'all' },
                    { label: 'Unread', value: 'unread' },
                    { label: 'Read', value: 'read' },
                  ]}
                  fullWidth
                  mb="sm"
                />

                <Menu.Label mt="sm">Keywords</Menu.Label>

                {(() => {
                  switch (projectKeywordsQuery.status) {
                    case 'idle':
                    case 'loading':
                      return <Skeleton h={36} radius="lg" />;

                    case 'error':
                      return (
                        <ErrorUI.Small
                          label="Failed to load keywords"
                          retry={projectKeywordsQuery.refetch}
                        />
                      );

                    case 'success':
                      return (
                        <MultiSelector
                          placeholder="All Keywords"
                          selectedValues={selectedKeywords}
                          setSelectedValues={setSelectedKeywords}
                          data={mapKeywordsToOptions(projectKeywordsQuery.data)}
                        />
                      );

                    default:
                      return assertNever(projectKeywordsQuery);
                  }
                })()}

                <Menu.Label mt="sm">Sort by</Menu.Label>
                <RelevanceSelector relevance={relevance} setRelevance={setRelevance} />

                <Menu.Label mt="sm">Ratings</Menu.Label>
                <MultiSelector
                  data={(['high', 'medium', 'low'] as const).map((rating) => ({
                    value: rating,
                    label: capitalize(rating),
                  }))}
                  selectedValues={selectedRatings}
                  setSelectedValues={setSelectedRatings}
                />

                <Box
                  mt="sm"
                  sx={{
                    position: 'relative',
                  }}
                >
                  <Menu.Label>Date range</Menu.Label>
                  <DatePickerInput
                    mb="sm"
                    clearable
                    type="range"
                    weekendDays={[]}
                    value={dateRange}
                    onChange={setDateRange}
                    renderDay={renderDay}
                    maxDate={new Date()}
                    placeholder="All Time (by fetched date)"
                    styles={(t) => ({
                      input: {
                        background: 'transparent',
                        border: `1px solid ${t.colors.gray[9]}`,
                      },
                      day: {
                        '&[data-outside]:not([data-disabled])': {
                          opacity: 1,
                          color: '#bfc0c4',
                        },
                      },
                    })}
                  />

                  <Tooltip
                    maw={250}
                    multiline
                    withinPortal
                    color="dark.5"
                    label="Filter mentions by when they were discovered by Remention"
                  >
                    <ActionIcon
                      top={5}
                      size="xs"
                      right={0}
                      color="gray"
                      pos="absolute"
                      variant="transparent"
                    >
                      <IconInfoCircle size={14} color="gray" />
                    </ActionIcon>
                  </Tooltip>
                </Box>

                <Menu.Label mt="sm">Labels</Menu.Label>
                {(() => {
                  switch (labelsQuery.status) {
                    case 'idle':
                    case 'loading':
                      return <Skeleton h={36} radius="lg" />;

                    case 'error':
                      return (
                        <ErrorUI.Small label="Failed to load labels" retry={labelsQuery.refetch} />
                      );

                    case 'success': {
                      const labels = labelsQuery.data;

                      if (labels.length === 0) {
                        return (
                          <Group spacing="xs" noWrap>
                            <Text size="sm" color="dimmed" ta="center" py="xs" ml="sm">
                              No labels found
                            </Text>

                            <InlineTextButton
                              ml="auto"
                              compact
                              color="pink.6"
                              onClick={() => {
                                setFilterMenuOpened(false);
                                openManageLabels();
                              }}
                              leftIcon={<Pencil size={16} />}
                            >
                              Manage labels
                            </InlineTextButton>
                          </Group>
                        );
                      }

                      return (
                        <Box pos="relative">
                          <InlineTextButton
                            ml="auto"
                            compact
                            size="xs"
                            color="pink.6"
                            onClick={() => {
                              setFilterMenuOpened(false);
                              openManageLabels();
                            }}
                            leftIcon={<Pencil size={16} />}
                            sx={{ position: 'absolute', top: -28, right: 0 }}
                          >
                            Manage
                          </InlineTextButton>

                          <MultiSelector
                            placeholder="All Labels"
                            selectedValues={selectedLabels}
                            setSelectedValues={setSelectedLabels}
                            data={labels.map((label) => ({
                              value: label.id,
                              label: label.value,
                            }))}
                          />
                        </Box>
                      );
                    }

                    default:
                      return assertNever(labelsQuery);
                  }
                })()}
              </Menu.Dropdown>
            </Menu>
          </Group>
        </ScrollArea>
      </Center>

      <Container size={largeScreen ? 'md' : 'sm'}>
        <Stack spacing="xl" key={activeTab.type}>
          <AiProviderErrorAlert keywords={projectKeywordsQuery.data} />

          {(() => {
            switch (query.status) {
              case 'loading':
                return (
                  <>
                    <Item.Loading />
                    <Item.Loading />
                    <Item.Loading />
                  </>
                );

              case 'error':
                return (
                  <Center w="100%">
                    <Paper p="xl" sx={(t) => ({ background: t.colors.dark[9] })}>
                      <ErrorUI
                        label="An error occurred loading your mentions"
                        retry={query.refetch}
                      />
                    </Paper>
                  </Center>
                );

              case 'success': {
                const firstPage = query.data.pages[0];
                switch (firstPage.type) {
                  case 'no_keywords':
                    return null;
                  case 'no_active_keywords':
                    return null;

                  case 'subscription_expired':
                    return (
                      <Center mih="30vh">
                        <FadeIn>
                          <Stack align="center" mt="xl">
                            <Box h={120} w={200}>
                              <RiveEmptyState animation="lock_open" />
                            </Box>

                            {(() => {
                              switch (firstPage.reason) {
                                case 'trial_ended':
                                  return (
                                    <>
                                      <Text size="sm" color="dimmed">
                                        Your free trial has ended{' '}
                                        {workspace.subscription.type === 'NO_CC_TRIAL' && (
                                          <Tooltip
                                            label={`Expired ${formatDistanceToNow(
                                              new Date(workspace.subscription.trialEndsAt)
                                            )} ago`}
                                            position="top"
                                          >
                                            <ActionIcon
                                              size="xs"
                                              color="pink"
                                              variant="transparent"
                                              sx={{
                                                display: 'inline-flex',
                                                verticalAlign: 'middle',
                                              }}
                                            >
                                              <InfoCircle size={16} strokeWidth={2} color="gray" />
                                            </ActionIcon>
                                          </Tooltip>
                                        )}
                                      </Text>

                                      <TranslucentButton
                                        color="pink"
                                        onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                                        leftIcon={<LockOpen size={18} />}
                                      >
                                        Please upgrade to continue
                                      </TranslucentButton>
                                    </>
                                  );

                                // TODO: handle all other cases better
                                default:
                                  return (
                                    <Text size="sm" color="dimmed" ta="center">
                                      Access to {activeTab.name} is unavailable. Your subscription
                                      has expired.
                                    </Text>
                                  );
                              }
                            })()}
                          </Stack>
                        </FadeIn>
                      </Center>
                    );

                  case 'platform_unavailable':
                    return (
                      <Center mih="30vh">
                        <FadeIn>
                          <Stack align="center" mt="xl">
                            <Box h={120} w={200}>
                              <RiveEmptyState animation="lock_open" />
                            </Box>
                            {workspace.subscription.type === 'NO_CC_TRIAL' ? (
                              <Text size="sm" color="dimmed">
                                Access to {activeTab.name} is unavailable during free trial
                              </Text>
                            ) : (
                              <Text size="sm" color="dimmed">
                                Your workspace doesn&apos;t have access to {activeTab.name}
                              </Text>
                            )}

                            <TranslucentButton
                              color="pink"
                              onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                              leftIcon={<LockOpen size={18} />}
                            >
                              Unlock access
                            </TranslucentButton>
                          </Stack>
                        </FadeIn>
                      </Center>
                    );

                  case 'success': {
                    const enrichedMentions = query.data.pages.flatMap((page) =>
                      page.type === 'success' ? Object.values(page.data).flat() : []
                    );

                    if (enrichedMentions.length === 0) {
                      const isFiltered = hasActiveFilters({
                        relevance,
                        readStatus,
                        selectedRatings,
                        selectedKeywords,
                        selectedLabels,
                        startDate: dateRange[0],
                        endDate: dateRange[1],
                      });

                      if (isFiltered && !justUpdatedKeywordId) {
                        return (
                          <Center mih="30vh">
                            <FadeIn>
                              <Stack align="center" mt="xl">
                                <Box h={80} w={130}>
                                  <RiveEmptyState animation="list_search" />
                                </Box>
                                <Text size="sm" color="dimmed" ta="center">
                                  No mentions found for the selected filters
                                </Text>
                                <Group mt="md">
                                  <TranslucentButton
                                    color="pink"
                                    onClick={clearFilters}
                                    leftIcon={<AdjustmentsHorizontal size={18} />}
                                  >
                                    Clear filters
                                  </TranslucentButton>
                                  <TranslucentButton
                                    variant="outline"
                                    color="gray"
                                    onClick={() => setFilterMenuOpened(true)}
                                    leftIcon={<Pencil size={18} />}
                                  >
                                    Edit filters
                                  </TranslucentButton>
                                </Group>
                              </Stack>
                            </FadeIn>
                          </Center>
                        );
                      }
                    }

                    return (
                      <Box>
                        <MentionGroup
                          platform={activeTab}
                          workspace={workspace}
                          mentions={enrichedMentions}
                          handleMentionClick={handleMentionClick}
                          onLearnMoreClick={handleLearnMoreClick}
                          onContactUsClick={hasSupportChannel ? handleContactUsClick : undefined}
                          onMarkAsRead={markMentionAsRead}
                          isMarkingAsRead={isMarkingAsRead}
                        />

                        {/* Add loading spinner and intersection observer target */}
                        <div ref={loadMoreRef}>
                          {query.isFetchingNextPage && (
                            <Center py="xl">
                              <Loader size="sm" />
                            </Center>
                          )}
                        </div>
                      </Box>
                    );
                  }

                  default:
                    return assertNever(firstPage);
                }
              }

              case 'idle':
                return null;

              default:
                return null;
            }
          })()}
        </Stack>
      </Container>

      <SubscriptionPlansPopup
        isOpen={isSubscriptionPlansPopupOpen}
        onClose={() => setIsSubscriptionPlansPopupOpen(false)}
        activePlan={
          workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined
        }
      />

      <Drawer
        title={showSelectableLabelManager ? 'Label mention' : 'Manage Labels'}
        opened={manageLabelsOpen}
        onClose={() => {
          closeManageLabels();
          setShowSelectableLabelManager(false);
        }}
      >
        {showSelectableLabelManager ? (
          <ManageLabels
            type="selectable"
            projectId={activeProject.id}
            activeMention={activeMention!}
            onSelectSuccess={() => {
              closeManageLabels();
              setShowSelectableLabelManager(false);
              query.refetch();
            }}
          />
        ) : (
          <ManageLabels type="default" projectId={activeProject.id} />
        )}
      </Drawer>

      <Drawer onClose={closeDrawer} opened={drawerOpen} withCloseButton={false}>
        <ScrollFadeContainer
          scrollAreaProps={{
            h: viewportSize.height - 50,
            offsetScrollbars: true,
            scrollbarSize: 8,
          }}
        >
          {!!activeKeyword && !!activeMention ? (
            <MentionDetails
              activeMention={activeMention}
              activeKeyword={activeKeyword}
              activeProject={activeProject}
              onResponse={sendReplyEvent}
              selectedTone={selectedTone}
              onToneSelect={setSelectedTone}
              selectedModel={selectedModel}
              selectedTools={selectedTools}
              setSelectedModel={setSelectedModel}
              setSelectedTools={setSelectedTools}
              characterLimit={characterLimit}
              setCharacterLimit={setCharacterLimit}
              onCreateCustomTone={openCreateCustomTone}
              onCloseParentDrawer={closeDrawer}
              activeReplyInstruction={activeReplyInstruction}
              setActiveReplyInstruction={setActiveReplyInstruction}
              automaticReadMentionsEnabled={automaticReadMentionsEnabled}
              onEditCustomTone={(t) => {
                setManageCustomToneInitialState({ type: 'edit_tone', initialTone: t });
                openCreateCustomTone();
              }}
              relevance={relevance}
              ratings={selectedRatings}
              onMarkAsRead={markMentionAsRead}
              isMarkingAsRead={isMarkingAsRead}
              onLabelMentionClick={() => {
                closeDrawer();
                openManageLabels();
                setShowSelectableLabelManager(true);
              }}
            />
          ) : (
            <ErrorUI
              label="No mention selected"
              retry={() => {
                closeDrawer();
              }}
            />
          )}
        </ScrollFadeContainer>
      </Drawer>

      <ManageCustomTone
        workspaceId={workspace.id}
        projectId={activeProject.id}
        isOpen={createCustomToneOpen}
        onClose={() => {
          closeCreateCustomTone();
          setManageCustomToneInitialState(undefined);
        }}
        initialState={manageCustomToneInitialState}
      />

      <Popup isOpen={isLearnMorePopupOpen} onClose={() => setIsLearnMorePopupOpen(false)}>
        <Popup.Header>Agents at work</Popup.Header>
        <Popup.Description>
          Our AI agents are scanning for relevant mentions across platforms
        </Popup.Description>
        <Popup.Body>
          <LoadingMentionQuestions />
        </Popup.Body>
      </Popup>
    </>
  );
};
