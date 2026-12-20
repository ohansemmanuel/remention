import axios from 'axios';
import { getAuth } from 'firebase/auth';

type AddLabelsToMentionParams = {
  url: string;
  projectId: string;
} & ({ labelId: string; labelIds?: never } | { labelId?: never; labelIds: string[] });

type AddLabelsToMentionSuccess = {
  type: 'success';
  data: {
    labelId?: string;
    labelIds?: string[];
  };
};

type AddLabelsToMentionError = {
  type: 'mention_not_found' | 'label_already_exists' | 'labels_already_exist' | 'error';
  message: string;
};

type AddLabelsToMentionResponse = AddLabelsToMentionSuccess | AddLabelsToMentionError;

export const addLabelsToMention = async (
  params: AddLabelsToMentionParams
): Promise<AddLabelsToMentionResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.post<AddLabelsToMentionSuccess>(
    '/api/project/mentions/labels',
    params,
    {
      headers: { Authorization: token ? `Bearer ${token}` : '' },
    }
  );

  return response.data;
};

export const addLabelToMention = async ({
  url,
  labelId,
  projectId,
}: {
  url: string;
  labelId: string;
  projectId: string;
}): Promise<AddLabelsToMentionResponse> => {
  return addLabelsToMention({ url, labelId, projectId });
};
