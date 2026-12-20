import axios from 'axios';
import { getAuth } from 'firebase/auth';

type RemoveLabelsFromMentionParams = {
  url: string;
  projectId: string;
} & ({ labelId: string; labelIds?: never } | { labelId?: never; labelIds: string[] });

type RemoveLabelsFromMentionSuccess = {
  type: 'success';
  data: {
    labelId?: string;
    labelIds?: string[];
  };
};

export const removeLabelsFromMention = async (params: RemoveLabelsFromMentionParams) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.delete<RemoveLabelsFromMentionSuccess>(
    '/api/project/mentions/labels',
    {
      headers: { Authorization: token ? `Bearer ${token}` : '' },
      data: params,
    }
  );
  return response.data;
};

export const removeLabelFromMention = async ({
  url,
  labelId,
  projectId,
}: {
  url: string;
  labelId: string;
  projectId: string;
}): Promise<RemoveLabelsFromMentionSuccess> => {
  return removeLabelsFromMention({ url, labelId, projectId });
};
