import { PropsWithChildren } from 'react';
import { MantineSize } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';

import { Back } from './Back';
import { AppLayout } from './AppLayout';
import WebsiteLayout from './WebsiteLayout';
import { StaticActionLayout } from './StaticActionLayout';

type Props =
  | {
      variant: 'app';
      flush?: boolean;
      projects: Project[];
      workspace: Workspace; // active workspace
      workspaces: Workspace[]; // all workspaces
    }
  | {
      variant: 'website';
    }
  | {
      variant: 'static_action';
      withLogo?: boolean;
      withPoweredBy?: boolean;
      partner?: {
        name: string;
        logo: string;
        primaryColor: string;
        calloutText: string;
      };
      styles?: {
        innerContainerSize?: MantineSize;
        outerContainerMaxWidth?: string;
        outerContainerWidth?: string;
      };
    };

export const Layout = (props: PropsWithChildren<Props>) => {
  switch (props.variant) {
    case 'app':
      return (
        <AppLayout
          flush={props.flush}
          projects={props.projects}
          workspace={props.workspace}
          workspaces={props.workspaces}
        >
          {props.children}
        </AppLayout>
      );

    case 'website':
      return <WebsiteLayout>{props.children}</WebsiteLayout>;

    case 'static_action':
      return (
        <StaticActionLayout
          styles={props.styles}
          partner={props.partner}
          withLogo={props.withLogo}
          withPoweredBy={props.withPoweredBy}
        >
          {props.children}
        </StaticActionLayout>
      );

    default:
      return assertNever(props);
  }
};

Layout.Back = Back;
