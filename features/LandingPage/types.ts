export type State = {
  heroAnimationComplete: boolean;
};

export type Msg = { type: 'hero_animation_complete_status'; payload: boolean };
