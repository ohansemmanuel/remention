import { CustomTone } from '../../CustomTone.types/CustomTone';

export type State =
  | {
      type: 'create_tone';
      action: 'idle';
    }
  | {
      type: 'create_tone';
      action: 'paste_text';
      loading: boolean;
    }
  | {
      type: 'create_tone';
      action: 'add_link';
      loading: boolean;
    }
  | {
      type: 'edit_tone';
      initialTone: CustomTone;
    };

export type Msg =
  | {
      type: 'tone_created';
      tone: CustomTone;
    }
  | {
      type: 'tone_updated';
      tone: CustomTone;
    }
  | {
      type: 'add_link_clicked';
    }
  | {
      type: 'paste_text_clicked';
    }
  | {
      type: 'create_tone_from_text_submitted';
      text: string;
    }
  | {
      type: 'create_tone_from_links_submitted';
      links: { url: string }[];
    }
  | {
      type: 'go_back_clicked';
    };

export type PasteTextFormValues = {
  text: string;
};

export type AddLinkFormValues = {
  links: { url: string }[];
};

export type EditCustomToneFormValues = {
  name: string;
  style: string;
  summary: string;
  userExamples: string[];
};
