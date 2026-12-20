import { useQuery } from 'react-query';

import { Item } from '@app/ui-lib/components/Item';
import { Error } from '@app/ui-lib/components/Error';
import { assertNever } from '@app/utils/assertNever';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import {
  getProjectSources,
  getProjectSourcesQueryKey,
} from '@app/domains/Sources/Sources.api/getProjectSources';

import { TextSourcesList } from './TextSourcesList';

type TextSourcesDataLoaderProps = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  activeProject: Project;
};

export const TextSourcesDataLoader = (props: TextSourcesDataLoaderProps) => {
  const query = useQuery(
    getProjectSourcesQueryKey([props.projectId, 'text']),
    () => getProjectSources(props.projectId, 'text'),
    {
      refetchInterval: (data) => {
        if (!data) return false;

        return data.some((source) => source.status === 'processing') ? 5000 : false;
      },
    }
  );

  switch (query.status) {
    case 'idle':
    case 'loading':
      return <Item.Loading />;

    case 'error':
      return <Error label="Something went wrong loading your text sources" retry={query.refetch} />;

    case 'success':
      return (
        <TextSourcesList
          sources={query.data}
          projectId={props.projectId}
          workspaceId={props.workspaceId}
          activeProject={props.activeProject}
        />
      );

    default:
      return assertNever(query);
  }
};
