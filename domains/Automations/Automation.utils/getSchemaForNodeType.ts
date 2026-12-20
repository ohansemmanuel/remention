import * as Yup from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export const getSchemaForNodeType = (node: AutomationCanvasNode) => {
  switch (node.type) {
    case 'trigger': {
      switch (node.data.variant) {
        case 'keyword_mentions':
          return Yup.object({
            keyword: Yup.string().required('Please select a keyword'),
            relevance: Yup.lazy((value) => {
              if (Array.isArray(value)) {
                return Yup.array()
                  .of(Yup.string().oneOf(['high', 'medium', 'low']))
                  .min(1, 'Please select at least one relevance rating')
                  .required('Please select a keyword relevance rating');
              } else {
                return Yup.string()
                  .oneOf(['high', 'medium', 'low'])
                  .required('Please select a keyword relevance rating');
              }
            }),
            activePlatforms: Yup.array()
              .of(Yup.string())
              .required('Please select at least one platform'),
          });

        case 'new_subreddit_post':
          return Yup.object({
            mode: Yup.string().oneOf(['standard', 'advanced']).optional(),
            subreddit: Yup.string().when('mode', {
              is: (mode: string | undefined) => mode !== 'advanced',
              then: (schema) => schema.required('Please select a subreddit'),
              otherwise: (schema) => schema.optional(),
            }),
            subredditRatios: Yup.array()
              .of(
                Yup.object({
                  name: Yup.string().required('Subreddit name is required'),
                  ratio: Yup.number()
                    .moreThan(0, 'Ratio must be greater than 0')
                    .max(100, 'Ratio cannot exceed 100')
                    .required('Ratio is required'),
                })
              )
              .when('mode', {
                is: 'advanced',
                then: (schema) =>
                  schema
                    .min(1, 'Please add at least one subreddit')
                    .test('total-ratio', 'Total subreddit ratio must equal 100', function (value) {
                      if (!value) return false;
                      const total = value.reduce((sum, item) => sum + item.ratio, 0);
                      return total === 100;
                    })
                    .required('Please add subreddits for advanced mode'),
                otherwise: (schema) => schema.optional(),
              }),
          });
      }
    }

    case 'action': {
      switch (node.data.variant) {
        case 'generate_or_modify_text':
          return Yup.object({
            prompt: Yup.string().required('Please enter a prompt'),
            selectedTone: Yup.string().required('Please select a tone'),
            temperature: Yup.number().required('Please enter a temperature'),
            systemPrompt: Yup.string().required('Please enter a system prompt'),
            memory: Yup.lazy((value) => {
              if (value == null) {
                return Yup.mixed().nullable();
              }
              return Yup.object({
                platform: Yup.string().required('Please select a platform'),
                connectedAccountId: Yup.string().required('Please select a connected account'),
              });
            }),
          });

        case 'guardrail':
          return Yup.object({
            prompt: Yup.string().required('Please enter a prompt'),
          });

        case 'post_reply':
          return Yup.object({
            platform: Yup.string().required('Please select a platform'),
            connectedAccountId: Yup.string().required('Please select a connected account'),
          });

        case 'humaniser':
          return Yup.object({}).nullable();

        case 'get_notified':
          return Yup.object({
            platform: Yup.string().required('Please select a platform'),
            connectedAccountId: Yup.string().required('Please select a connected account'),
          });

        case 'webhook':
          return Yup.object({
            url: Yup.string()
              .url('Please enter a valid URL')
              .required('Please enter a webhook URL'),
            signingSecret: Yup.string().optional(),
          });

        default:
          return assertNever(node.data);
      }
    }

    default:
      return assertNever(node);
  }
};
