import React from 'react';
import { useQuery } from 'react-query';

import { assertNever } from '@app/utils/assertNever';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Project } from '@app/domains/Project/Project.types/Project';
import { useIsDoNotExposeToClientPath } from '@app/utils/isDoNotExposeToClientPath';
import {
  getProjectKeywords,
  getProjectKeywordsQueryKey,
} from '@app/domains/Project/Project.api/getProjectKeywords';

import { KeywordMentionsTriggerNodeMenu } from './KeywordMentionsTriggerNodeMenu';
import { KeywordMentionsTriggerNodeContent } from './KeywordMentionsTriggerNodeContent';
import { KeywordMentionsTriggerData } from './types';

type Props = {
  id: string;
  selected: boolean;
  parentHovered: boolean;
  data: KeywordMentionsTriggerData;
  deleteNode: (nodeId: string) => void;
  updateNodeData: (nodeId: string, newData: KeywordMentionsTriggerData) => void;
};

const useProjectKeywordsQuery = (currentProject: Project | null) => {
  if (!currentProject) {
    throw new Error('Current project does not exist. Invalid user state - onboarding or otherwise');
  }

  const isDoNotExposeToClientPath = useIsDoNotExposeToClientPath();

  return useQuery(
    getProjectKeywordsQueryKey([currentProject.id]),
    () => getProjectKeywords(currentProject.id),
    {
      enabled: !isDoNotExposeToClientPath,
    }
  );
};

export const KeywordMentionsTriggerDataLoader = ({
  id,
  data,
  selected,
  deleteNode,
  updateNodeData,
  parentHovered,
}: Props) => {
  const { currentProject } = useApp();
  const keywordsQuery = useProjectKeywordsQuery(currentProject);

  const isProcessingNode =
    data.runState?.status === 'loading' || data.runState?.status === 'paused';

  switch (keywordsQuery.status) {
    case 'loading':
    case 'idle':
      return (
        <FadeIn key={keywordsQuery.status}>
          <KeywordMentionsTriggerNodeContent.Loading />
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={keywordsQuery.status}>
          <ErrorUI.Small label="Error loading keywords" retry={keywordsQuery.refetch} />
        </FadeIn>
      );

    case 'success':
      return (
        <FadeIn key={keywordsQuery.status}>
          <KeywordMentionsTriggerNodeMenu
            id={id}
            data={data}
            selected={selected}
            deleteNode={deleteNode}
            updateNodeData={updateNodeData}
            keywords={keywordsQuery.data.data}
            show={(selected || parentHovered) && !isProcessingNode}
          />

          <KeywordMentionsTriggerNodeContent data={data} keywords={keywordsQuery.data.data} />
        </FadeIn>
      );

    default:
      return assertNever(keywordsQuery);
  }
};
