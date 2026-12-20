import { CustomTone } from '@app/domains/CustomTone/CustomTone.types/CustomTone';

export const getCustomToneInstructions = (customTone: CustomTone) => {
  return `
    Write in the following custom tone:

    <styleGuide>
    ${customTone.style}
    </styleGuide>

    <userExamples>
    ${customTone.userExamples.map((example, i) => `Example ${i + 1}: "${example}"`).join('\n')}
    </userExamples>

    Important guidelines:
    - Follow the style guide precisely to maintain consistency
    - Use the user examples as reference for tone and structure
    - Adapt the style naturally to the context while preserving its core elements
    `;
};
