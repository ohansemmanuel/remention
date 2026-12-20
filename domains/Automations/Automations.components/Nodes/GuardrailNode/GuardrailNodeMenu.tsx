import { NodeToolbarContainer } from '../../NodeToolbarContainer';

import { DeleteNode } from '../../DeleteNode';

type Props = {
  id: string;
  show: boolean;
  selected: boolean;
  deleteNode: (nodeId: string) => void;
};

export const GuardrailNodeMenu = ({ id, show, deleteNode, selected }: Props) => {
  return (
    <NodeToolbarContainer show={show} selected={selected}>
      <DeleteNode handleDelete={() => deleteNode(id)} />
    </NodeToolbarContainer>
  );
};
