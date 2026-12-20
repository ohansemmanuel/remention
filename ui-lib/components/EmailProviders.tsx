import React from 'react';
import Image from 'next/image';
import { ActionIcon, Anchor, Group, Tooltip } from '@mantine/core';

export const EmailProviders = ({ openLinksInNewTab = false }: { openLinksInNewTab?: boolean }) => {
  const newTabParams = openLinksInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};

  return (
    <Group>
      <Tooltip label="Gmail" color="black">
        <Anchor href="https://gmail.com" {...newTabParams}>
          <ActionIcon>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="52 42 88 66">
              <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
              <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
              <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
              <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
              <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
            </svg>
          </ActionIcon>
        </Anchor>
      </Tooltip>

      <Tooltip label="Outlook" color="black">
        <Anchor href="https://outlook.live.com/mail" {...newTabParams}>
          <ActionIcon>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 103.173 104.313">
              <path
                d="M64.567 22.116v20.405l7.13 4.49c.188.054.596.058.784 0l30.688-20.69c0-2.45-2.284-4.205-3.573-4.205h-35.03z"
                fill="#0072c6"
              />
              <path
                d="m64.567 50.133 6.507 4.47c.917.674 2.022 0 2.022 0-1.101.674 30.077-20.036 30.077-20.036V72.07c0 4.083-2.613 5.795-5.551 5.795h-33.06v-27.73z"
                fill="#0072c6"
              />
              <path
                d="M11.321 20.958c-.566 0-1.017.266-1.35.797-.333.531-.5 1.234-.5 2.109 0 .888.167 1.59.5 2.106.333.517.77.774 1.31.774.557 0 .999-.251 1.325-.753.326-.502.49-1.199.49-2.09 0-.929-.158-1.652-.475-2.169-.317-.516-.75-.774-1.3-.774z"
                fill="#0072c6"
                transform="translate(-13.481 -41.384) scale(3.91787)"
              />
              <path
                d="M3.441 13.563v20.375l15.5 3.25V10.563l-15.5 3zm10.372 13.632c-.655.862-1.509 1.294-2.563 1.294-1.027 0-1.863-.418-2.51-1.253-.646-.836-.97-1.924-.97-3.266 0-1.417.328-2.563.985-3.438s1.527-1.313 2.61-1.313c1.023 0 1.851.418 2.482 1.256.632.838.948 1.942.948 3.313.001 1.409-.327 2.545-.982 3.407z"
                fill="#0072c6"
                transform="translate(-13.481 -41.384) scale(3.91787)"
              />
            </svg>
          </ActionIcon>
        </Anchor>
      </Tooltip>

      <Tooltip label="Proton mail" color="black">
        <Anchor href="https://account.proton.me/mail" {...newTabParams}>
          <ActionIcon>
            <svg viewBox="0 0 552 552" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M0 130C0 58.203 58.203 0 130 0h292c71.797 0 130 58.203 130 130v292c0 71.797-58.203 130-130 130H130C58.203 552 0 493.797 0 422V130Z"
                fill="#fff"
              />
              <path
                d="M102 149.043c0-6.777 7.898-10.484 13.111-6.155L253 257.4c13.334 11.073 32.666 11.073 46 0l137.889-114.512c5.213-4.329 13.111-.622 13.111 6.155V384c0 19.882-16.118 36-36 36H138c-19.882 0-36-16.118-36-36V149.043Z"
                fill="#6D4AFF"
              />
              <path
                d="m322.981 237.484.019.016-69.442 61.341c-11.83 10.449-29.512 10.713-41.647.62L102 208.053v-59.01c0-6.777 7.898-10.484 13.111-6.155L253 257.4c13.334 11.073 32.666 11.073 46 0l23.981-19.916Z"
                fill="url(#a)"
              />
              <path
                d="M376 193.455V420h38c19.882 0 36-16.119 36-36V149.043c0-6.777-7.898-10.485-13.111-6.154L376 193.455Z"
                fill="url(#b)"
              />
              <defs>
                <linearGradient
                  id="a"
                  x1="364.5"
                  y1="277.5"
                  x2="285.177"
                  y2="-61.141"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop />
                  <stop offset="1" />
                </linearGradient>
                <linearGradient
                  id="b"
                  x1="556"
                  y1="603.5"
                  x2="285.302"
                  y2="25.231"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset=".271" />
                  <stop offset="1" />
                </linearGradient>
              </defs>
            </svg>
          </ActionIcon>
        </Anchor>
      </Tooltip>

      <Tooltip label="ICloud mail" color="black">
        <Anchor href="https://www.icloud.com/mail" {...newTabParams}>
          <ActionIcon>
            <Image src="/images/icloud_mail.png" width={28} height={28} alt="Icloud email" />
          </ActionIcon>
        </Anchor>
      </Tooltip>

      <Tooltip label="Zoho mail" color="black">
        <Anchor href="https://mail.zoho.com" {...newTabParams}>
          <ActionIcon>
            <Image src="/images/zoho_mail.png" width={28} height={28} alt="Icloud email" />
          </ActionIcon>
        </Anchor>
      </Tooltip>
    </Group>
  );
};
