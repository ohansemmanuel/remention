import React from 'react';
import { useQuery } from 'react-query';

import {
  getProjectSources,
  getProjectSourcesQueryKey,
} from '@app/domains/Sources/Sources.api/getProjectSources';
import { assertNever } from '@app/utils/assertNever';
import { Item } from '@app/ui-lib/components/Item';
import { Error } from '@app/ui-lib/components/Error';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { WebsiteSourcesList } from './WebsiteSourcesList';

type WebsiteSourcesDataLoaderProps = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  activeProject: Project;
};

export const WebsiteSourcesDataLoader = (props: WebsiteSourcesDataLoaderProps) => {
  const query = useQuery(
    getProjectSourcesQueryKey([props.projectId, 'website']),
    () => getProjectSources(props.projectId, 'website'),
    {
      refetchInterval: (data) => {
        if (!data) return false;

        // Poll every 5 seconds if there are any sources that are processing
        return data.some((source) => source.status === 'processing') ? 5000 : false;
      },
    }
  );

  switch (query.status) {
    case 'idle':
    case 'loading':
      return <Item.Loading />;

    case 'error':
      return (
        <Error label="Something went wrong loading your website sources" retry={query.refetch} />
      );

    case 'success': {
      return (
        <WebsiteSourcesList
          sources={query.data}
          projectId={props.projectId}
          workspaceId={props.workspaceId}
          activeProject={props.activeProject}
        />
      );
    }

    default:
      return assertNever(query);
  }
};
