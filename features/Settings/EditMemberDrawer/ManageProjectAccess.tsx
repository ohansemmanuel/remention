import { Avatar } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

type Props = {
  allProjects: Project[];
  selectedProjectIds: ProjectId[];
  handleProjectAccessToggle: (projectId: ProjectId) => void;
};

export const ManageProjectAccess = ({
  allProjects,
  selectedProjectIds,
  handleProjectAccessToggle,
}: Props) => {
  return (
    <ItemGroup title="Manage Project Access">
      {allProjects.map((project) => (
        <Item
          key={project.id}
          variant="checkbox"
          checked={selectedProjectIds.includes(project.id)}
          onClick={(e) => handleProjectAccessToggle(project.id)}
        >
          <Item.Avatar color="white" size="lg">
            <Avatar size="100%" radius="50%" src={`${GOOGLE_FAVICON_URL}${project.url}`}>
              {project.name[0].toUpperCase()}
            </Avatar>
          </Item.Avatar>

          <Item.Content>
            <Item.Title>{project.name}</Item.Title>
            <Item.Description>{project.url}</Item.Description>
          </Item.Content>
        </Item>
      ))}
    </ItemGroup>
  );
};
