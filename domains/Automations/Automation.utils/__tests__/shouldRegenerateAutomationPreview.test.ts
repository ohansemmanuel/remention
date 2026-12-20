import { AutomationFlow } from '../../Automation.types/AutomationFlow';
import {
  shouldRegenerateAutomationPreview,
  PREVIEW_REGENERATION_COOLDOWN_MS,
} from '../shouldRegenerateAutomationPreview';

const createFlow = (label: string, x = 0): AutomationFlow => ({
  nodes: [
    {
      id: 'trigger',
      type: 'trigger',
      position: { x, y: 0 },
      data: { variant: 'new_subreddit_post', subreddit: 'test', label },
    },
  ],
  edges: [],
  viewport: { x, y: 0, zoom: 1 },
});

describe('shouldRegenerateAutomationPreview', () => {
  const now = 1_000_000_000;

  it('regenerates when the structure changed and there is no preview yet', () => {
    expect(
      shouldRegenerateAutomationPreview({
        now,
        lastPreviewUpdate: null,
        nextFlow: createFlow('b'),
        previousFlow: createFlow('a'),
      })
    ).toBe(true);
  });

  it('ignores position and viewport changes', () => {
    expect(
      shouldRegenerateAutomationPreview({
        now,
        lastPreviewUpdate: null,
        nextFlow: createFlow('a', 100),
        previousFlow: createFlow('a'),
      })
    ).toBe(false);
  });

  it('waits for the cooldown', () => {
    const params = { now, nextFlow: createFlow('b'), previousFlow: createFlow('a') };

    expect(shouldRegenerateAutomationPreview({ ...params, lastPreviewUpdate: now - 1000 })).toBe(
      false
    );
    expect(
      shouldRegenerateAutomationPreview({
        ...params,
        lastPreviewUpdate: now - PREVIEW_REGENERATION_COOLDOWN_MS,
      })
    ).toBe(true);
  });
});
