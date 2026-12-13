const suppression =
  /^eslint-disable-(?:next-line|line) (?!umpire\/no-code-comments )[@\w/-]+ -- \S/u;

export default {
  meta: {
    messages: {
      comment:
        'Remove this comment or use a necessary, rule-specific lint suppression.',
    },
    schema: [],
    type: 'suggestion',
  },
  create(context) {
    return {
      Program() {
        const { sourceCode } = context;
        for (const comment of sourceCode.getAllComments()) {
          if (comment.range[0] === 0 && sourceCode.text.startsWith('#!')) {
            continue;
          }
          if (!suppression.test(comment.value.trim())) {
            context.report({ loc: comment.loc, messageId: 'comment' });
          }
        }
      },
    };
  },
};
