// How each kind of delivery attempt reads in plain words: [title, meaning, colour].
export const OUTCOMES = {
  delivered: ['It arrived', 'The receiver accepted it.', '#187a45'],
  rejected: ['Refused for good', 'The receiver said no (a 4xx answer). Retrying would not help, so Boomerang stopped.', '#c62828'],
  server_error: ['The receiver failed', 'It answered with a server error (5xx). Boomerang will try again.', '#b7791f'],
  no_reply: ['No answer came back', 'It may have done the work, but the reply never arrived. Boomerang cannot know, so it tries again.', '#b7791f'],
  refused: ['Could not connect', 'Nothing answered at that address. Boomerang will try again.', '#c62828'],
};
