import { AlertTriangle } from 'tabler-icons-react';
import React, { PropsWithChildren, useEffect } from 'react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';
import { Stack, Text, em, getBreakpointValue, useMantineTheme, Button } from '@mantine/core';

import { Popup } from '../Popup';
import { Item } from '../Item';

/**
 * Optional embeddable video (e.g. a Loom or YouTube embed URL) shown in the mobile notice.
 * The video is hidden when unset.
 */
const MOBILE_NOTICE_VIDEO_URL = process.env.NEXT_PUBLIC_MOBILE_NOTICE_VIDEO_URL;

type Props = {
  title: string;
  description: string;
  onClose: () => void;
};

export const UnoptimisedForMobile = ({
  title,
  children,
  description,
  onClose,
}: PropsWithChildren<Props>) => {
  const theme = useMantineTheme();
  const sm = getBreakpointValue(theme.breakpoints.sm);

  const isMobileViewport = useMediaQuery(`(max-width: ${em(sm)})`);

  const [isPopupOpen, { open: openPopup, close: closePopup }] = useDisclosure(isMobileViewport);

  useEffect(() => {
    if (isMobileViewport) {
      openPopup();
    } else {
      closePopup();
    }
  }, [isMobileViewport]);

  return (
    <>
      {children}

      <Popup isOpen={isPopupOpen} onClose={onClose}>
        <Popup.Body py="xl">
          <Stack>
            <Text size="xl" color="white" fw={500}>
              {title}
            </Text>

            {MOBILE_NOTICE_VIDEO_URL ? (
              <div
                style={{
                  height: 0,
                  position: 'relative',
                  paddingBottom: '56.25%',
                }}
              >
                <iframe
                  src={MOBILE_NOTICE_VIDEO_URL}
                  frameBorder="0"
                  allowFullScreen
                  style={{
                    width: '100%',
                    height: '100%',
                    position: 'absolute',
                    top: 0,
                    left: 0,
                  }}
                  title="Demo video"
                />
              </div>
            ) : null}

            <Item>
              <Item.Avatar color="red">
                <AlertTriangle />
              </Item.Avatar>

              <Item.Content>
                <Item.Description>{description}</Item.Description>
              </Item.Content>
            </Item>

            <Button onClick={onClose} variant="subtle" color="dark" size="sm">
              Got it
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>
    </>
  );
};
