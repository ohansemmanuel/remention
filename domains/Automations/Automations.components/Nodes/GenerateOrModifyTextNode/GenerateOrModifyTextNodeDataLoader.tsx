import { useNodes } from '@xyflow/react';
import React, { useEffect, useRef } from 'react';

import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Source } from '@app/domains/Sources/Sources.types/Source';
import {
  AutomationCanvasNode,
  SubredditTriggerNode,
  isAdvancedSubredditTriggerNode,
  isStandardSubredditTriggerNode,
} from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';
import { ConnectedProvider } from '@app/domains/Social/Social.types/SocialProvider';
import { useCustomTones } from '@app/domains/CustomTone/CustomTone.api/useCustomTones';
import { useProjectSources } from '@app/domains/Sources/Sources.api/useProjectSources';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';

import { SUBREDDIT_PROMPTS } from './constants';
import { GenerateOrModifyTextData } from './types';
import { GenerateOrModifyTextNodeMenu } from './GenerateOrModifyTextNodeMenu';
import { GenerateOrModifyTextNodeContent } from './GenerateOrModifyTextNodeContent';

type Props = {
  id: string;
  parentHovered: boolean;
  parentSelected?: boolean;
  data: GenerateOrModifyTextData;
  updateNodeData: (nodeId: string, newData: GenerateOrModifyTextData) => void;
  deleteNode: (nodeId: string) => void;
};

const useCustomTonesQuery = (currentProject: Project | null) => {
  if (!currentProject) {
    throw new Error('Current project does not exist. Invalid user state - onboarding or otherwise');
  }

  return useCustomTones(currentProject.id);
};

const useSourcesQuery = (currentProject: Project | null) => {
  if (!currentProject) {
    throw new Error('Current project does not exist. Invalid user state - onboarding or otherwise');
  }

  return useProjectSources(currentProject.id, 'website', 'ready');
};

const useConnectedProvidersQuery = (currentProject: Project | null) => {
  if (!currentProject) {
    throw new Error('Current project does not exist. Invalid user state - onboarding or otherwise');
  }

  return useProjectConnectedProviders(currentProject.id);
};

type DataLoaderState =
  | { status: 'loading' }
  | { status: 'error'; error: Error; refetch: () => void }
  | {
      status: 'success';
      data: {
        customTones: CustomTone[];
        sources: Source[];
        connectedAccounts: ConnectedProvider[];
      };
    };

const useDataLoader = (currentProject: Project | null): DataLoaderState => {
  const customTonesQuery = useCustomTonesQuery(currentProject);
  const sourcesQuery = useSourcesQuery(currentProject);
  const connectedProvidersQuery = useConnectedProvidersQuery(currentProject);

  // If any query is loading, return loading state
  if (
    customTonesQuery.status === 'loading' ||
    customTonesQuery.status === 'idle' ||
    sourcesQuery.status === 'loading' ||
    sourcesQuery.status === 'idle' ||
    connectedProvidersQuery.status === 'loading' ||
    connectedProvidersQuery.status === 'idle'
  ) {
    return { status: 'loading' };
  }

  // If any query has an error, return error state
  if (customTonesQuery.status === 'error') {
    return {
      status: 'error',
      error: customTonesQuery.error as Error,
      refetch: customTonesQuery.refetch,
    };
  }

  if (sourcesQuery.status === 'error') {
    return {
      status: 'error',
      error: sourcesQuery.error as Error,
      refetch: sourcesQuery.refetch,
    };
  }

  if (connectedProvidersQuery.status === 'error') {
    return {
      status: 'error',
      error: connectedProvidersQuery.error as Error,
      refetch: connectedProvidersQuery.refetch,
    };
  }

  // All queries successful
  if (
    customTonesQuery.status === 'success' &&
    sourcesQuery.status === 'success' &&
    connectedProvidersQuery.status === 'success'
  ) {
    return {
      status: 'success',
      data: {
        customTones: customTonesQuery.data.data,
        sources: sourcesQuery.data,
        connectedAccounts: connectedProvidersQuery.data.data[0],
      },
    };
  }

  // Fallback to loading
  return { status: 'loading' };
};

/**
 * Get subreddit trigger node info
 */
const useSubredditTriggerInfo = () => {
  const nodes = useNodes<AutomationCanvasNode>();

  const subredditTriggerNode = nodes.find(
    (node) => node.type === 'trigger' && node.data.variant === 'new_subreddit_post'
  ) as SubredditTriggerNode | undefined;

  if (!subredditTriggerNode) {
    return { isAdvancedMode: false, availableSubreddits: [] };
  }

  if (isAdvancedSubredditTriggerNode(subredditTriggerNode)) {
    const availableSubreddits =
      subredditTriggerNode.data.subredditRatios?.map((sr) => sr.name) || [];
    return { isAdvancedMode: true, availableSubreddits };
  }

  if (isStandardSubredditTriggerNode(subredditTriggerNode)) {
    const availableSubreddits = subredditTriggerNode.data.subreddit
      ? [subredditTriggerNode.data.subreddit]
      : [];
    return { isAdvancedMode: false, availableSubreddits };
  }

  return { isAdvancedMode: false, availableSubreddits: [] };
};

/**
 * Initialize subreddit contexts when available subreddits change
 */
const useSubredditContextsInitializer = ({
  id,
  data,
  availableSubreddits,
  isAdvancedMode,
  updateNodeData,
}: {
  id: string;
  data: GenerateOrModifyTextData;
  availableSubreddits: string[];
  isAdvancedMode: boolean;
  updateNodeData: (nodeId: string, newData: GenerateOrModifyTextData) => void;
}) => {
  const prevIsAdvancedMode = useRef(isAdvancedMode);
  const prevAvailableSubreddits = useRef(JSON.stringify(availableSubreddits.sort()));

  const localPreviousSubredditContexts = useRef<
    GenerateOrModifyTextData['subredditContexts'] | null
  >(null);

  useEffect(() => {
    const currentAvailableSubreddits = JSON.stringify(availableSubreddits.sort());
    const modeChanged = prevIsAdvancedMode.current !== isAdvancedMode;
    const subredditsChanged = prevAvailableSubreddits.current !== currentAvailableSubreddits;

    // Only run the logic if the mode or the subreddits have actually changed.
    if (!modeChanged && !subredditsChanged) {
      // update the local copy of the previous subreddit contexts. check if truthy as transitioning to basic sets "undefined"
      if (data.subredditContexts) {
        localPreviousSubredditContexts.current = data.subredditContexts;
      }
      return;
    }

    let targetContexts: GenerateOrModifyTextData['subredditContexts'];

    if (!isAdvancedMode) {
      // In basic mode, there should be no subreddit-specific contexts.
      targetContexts = undefined;

      // keep a local copy of the previous subreddit contexts before we clear them so we can potentially restore them
      if (data.subredditContexts) {
        localPreviousSubredditContexts.current = data.subredditContexts;
      }
    } else {
      // In advanced mode, build the contexts based on available subreddits.
      const newContexts: NonNullable<GenerateOrModifyTextData['subredditContexts']> = {};

      availableSubreddits.forEach((sr) => {
        const key = sr.toLowerCase();
        // Preserve existing user-written prompts, otherwise use defaults.
        const existingContext = localPreviousSubredditContexts.current?.[key];
        const defaultContext = SUBREDDIT_PROMPTS[key as keyof typeof SUBREDDIT_PROMPTS];

        newContexts[key] = {
          prompt: existingContext?.prompt ?? defaultContext?.prompt ?? '',
          systemPrompt: existingContext?.systemPrompt ?? defaultContext?.systemPrompt ?? '',
        };
      });

      targetContexts = newContexts;
    }

    // Since we've already confirmed a change is needed, we can update directly without infinite re-renders.
    updateNodeData(id, { ...data, subredditContexts: targetContexts });

    // Update the refs for the next render.
    prevIsAdvancedMode.current = isAdvancedMode;
    prevAvailableSubreddits.current = currentAvailableSubreddits;
  }, [isAdvancedMode, availableSubreddits, data, id, updateNodeData]);
};

export const GenerateOrModifyTextNodeDataLoader = ({
  id,
  data,
  updateNodeData,
  deleteNode,
  parentHovered,
  parentSelected = false,
}: Props) => {
  const { currentProject } = useApp();

  const dataLoader = useDataLoader(currentProject);

  const { isAdvancedMode, availableSubreddits } = useSubredditTriggerInfo();

  useSubredditContextsInitializer({
    id,
    data,
    updateNodeData,
    isAdvancedMode,
    availableSubreddits,
  });

  const isProcessingNode =
    data.runState?.status === 'loading' || data.runState?.status === 'paused';

  switch (dataLoader.status) {
    case 'loading':
      return (
        <FadeIn key={dataLoader.status}>
          <GenerateOrModifyTextNodeContent.Loading />
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={dataLoader.status}>
          <ErrorUI.Small label="Error loading data" retry={dataLoader.refetch} />
        </FadeIn>
      );

    case 'success':
      return (
        <FadeIn key={dataLoader.status}>
          <GenerateOrModifyTextNodeMenu
            id={id}
            data={data}
            selected={parentSelected}
            updateNodeData={updateNodeData}
            deleteNode={deleteNode}
            sources={dataLoader.data.sources}
            customTones={dataLoader.data.customTones}
            connectedAccounts={dataLoader.data.connectedAccounts}
            show={(parentHovered || parentSelected) && !isProcessingNode}
          />

          <GenerateOrModifyTextNodeContent
            id={id}
            data={data}
            hovered={parentHovered}
            updateNodeData={updateNodeData}
            customTones={dataLoader.data.customTones}
            availableSubreddits={availableSubreddits}
            mode={isAdvancedMode ? 'advanced_subreddit_trigger' : undefined}
          />
        </FadeIn>
      );

    default:
      return assertNever(dataLoader);
  }
};
