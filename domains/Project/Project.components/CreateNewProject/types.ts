export type Steps =
  | {
      type: 'initial_entry';
    }
  | {
      type: 'edit_project_details';
    };

export type Msg =
  | {
      type: 'loading_suggested_metadata';
    }
  | {
      type: 'project_created';
      payload: {
        workspaceSlug: string;
        projectSlug: string;
      };
    }
  | {
      type: 'metadata_loaded';
      metadata: {
        title: string;
        description: string;
        image: string | null;
        keywords: { value: string; query: string; ratingFocus: string }[];
      };
    };

export type onMsg = (msg: Msg) => void;
