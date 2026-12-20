import dedent from 'dedent';
import Handlebars from 'handlebars';

const mentionChatUserPromptRaw = dedent`
<task>
Reply the following social media post while acting as our social media agent. You represent the company, {{project.name}}. 
</task> 

<about_us>
    {{project.description}}

    <important>
        Do not make up any information about {{project.name}} outside what is supplied above, or that you've verified using the tools available to you.
    </important>
</about_us>

<social_media_post>
    <platform> {{post.platform}} </platform>
    <title> {{post.title}} </title>
    <body> {{post.body}} </body>
</social_media_post>
`;

export const mentionChatUserPrompt = Handlebars.compile<{
  project: {
    name: string;
    description: string;
  };
  post: {
    platform: string;
    title: string;
    body: string;
  };
}>(mentionChatUserPromptRaw);
