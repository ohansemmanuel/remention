import { useRef } from 'react';

type Props = React.DetailedHTMLProps<
  React.IframeHTMLAttributes<HTMLIFrameElement>,
  HTMLIFrameElement
> & {
  title: string;
};

export const SelfAdjustingIframe = (props: Props) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  return (
    <iframe
      {...props}
      ref={iframeRef}
      title={props.title}
      onLoad={() => {
        const iframeNode = iframeRef.current;
        if (iframeNode?.contentWindow) {
          iframeNode.width = `${iframeNode.contentWindow.document.body.scrollWidth}`;
          iframeNode.height = `${iframeNode.contentWindow.document.body.scrollHeight}`;
        }
      }}
    />
  );
};
