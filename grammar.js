/**
 * @file A Tree-sitter grammar for HARK, a rule language for matching HAR files.
 * @license MIT
 * @see {@link https://github.com/hypertext-instruments/hark/blob/main/docs/spec.md#formal-grammar}
 *
 * It accepts every file that HARK does. It also accepts some that HARK does not, such as
 * chained comparisons, because an editor shows files that are still being written.
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// From loosest to tightest binding, in the order of the formal grammar.
const PREC = {
  or: 1,
  and: 2,
  not: 3,
  compare: 4,
  // The operand of `within` is a sum, so it ends at `and` or a comparison.
  within: 5,
  sum: 6,
  product: 7,
  fallback: 8,
  // The operand of `at` is a unary expression, so it ends at any binary operator.
  unary: 9,
  postfix: 10,
};

const COMPARE_WORDS = [
  "matches",
  "contains",
  "icontains",
  "startswith",
  "istartswith",
  "endswith",
  "iendswith",
  "iequals",
];

const MODIFIERS = [
  "nocase",
  "fullword",
  "wide",
  "ascii",
  "base64",
  "base64url",
  "urlenc",
  "hexenc",
  "private",
  "redact",
];

// prettier-ignore
const RESERVED = [
  ...COMPARE_WORDS, ...MODIFIERS,
  "all", "and", "any", "at", "bool", "condition", "const", "defined", "entry", "external",
  "false", "for", "global", "import", "in", "include", "list", "log", "meta", "none", "not",
  "number", "of", "or", "page", "patterns", "rule", "scope", "select", "string", "them",
  "true", "where", "with", "within", "xor",
];

/**
 * One or more of `rule`, with commas between them.
 *
 * @param {RuleOrLiteral} rule
 */
const commaSep1 = (rule) => seq(rule, repeat(seq(",", rule)));

export default grammar({
  name: "hark",

  word: ($) => $.identifier,

  extras: ($) => [/\s/, $.comment],

  supertypes: ($) => [$.declaration, $.expression],

  reserved: {
    global: (_) => RESERVED,
    // After a dot, reserved words are ordinary names.
    field: (_) => [],
  },

  rules: {
    source_file: ($) => repeat($.declaration),

    declaration: ($) =>
      choice(
        $.include_declaration,
        $.import_declaration,
        $.const_declaration,
        $.external_declaration,
        $.rule_declaration,
      ),

    // Declarations.

    include_declaration: ($) => seq("include", field("path", $.string)),

    import_declaration: ($) => seq("import", field("name", $.string)),

    const_declaration: ($) =>
      seq("const", field("name", $.identifier), "=", field("value", $.expression)),

    external_declaration: ($) =>
      seq(
        "external",
        field("type", alias(choice("string", "number", "bool", "list"), $.type)),
        field("name", $.identifier),
        optional(seq("=", field("default", $.expression))),
      ),

    rule_declaration: ($) =>
      seq(
        repeat(choice("private", "global")),
        "rule",
        field("name", $.identifier),
        optional(field("tags", $.tags)),
        field("body", $.rule_body),
      ),

    tags: ($) => seq(":", repeat1(alias($.identifier, $.tag))),

    rule_body: ($) =>
      seq(
        "{",
        optional($.meta_section),
        optional($.scope_section),
        optional($.patterns_section),
        optional($.select_section),
        $.condition_section,
        "}",
      ),

    // Sections.

    meta_section: ($) => seq("meta", ":", repeat1($.meta_entry)),

    meta_entry: ($) =>
      seq(
        field("name", $.identifier),
        "=",
        field("value", choice($.string, $.number, $.negative_number, $.boolean)),
      ),

    negative_number: ($) => seq("-", $.number),

    scope_section: ($) => seq("scope", ":", alias(choice("entry", "page", "log"), $.scope)),

    patterns_section: ($) => seq("patterns", ":", repeat1($.pattern_definition)),

    pattern_definition: ($) =>
      seq(
        field("name", $.pattern_identifier),
        "=",
        field("value", choice($.string, $.regex, $.byte_pattern)),
        repeat($.modifier),
        optional($.targets),
      ),

    modifier: ($) => choice(...MODIFIERS, seq("xor", optional($.xor_range))),

    xor_range: ($) => seq("(", field("low", $.number), "-", field("high", $.number), ")"),

    targets: ($) => seq("in", commaSep1($._path)),

    select_section: ($) => seq("select", ":", repeat1($.set_definition)),

    set_definition: ($) =>
      seq(field("name", $.identifier), "=", field("value", $.expression)),

    condition_section: ($) => seq("condition", ":", $.expression),

    // Expressions.

    expression: ($) =>
      choice(
        $.string,
        $.number,
        $.boolean,
        $.regex,
        $._path,
        $.pattern_test,
        $.match_count,
        $.match_offset,
        $.match_length,
        $.of_expression,
        $.for_expression,
        $.sequence_expression,
        $.with_expression,
        $.list,
        $.list_comprehension,
        $.unary_expression,
        $.binary_expression,
        $.parenthesized_expression,
      ),

    parenthesized_expression: ($) => seq("(", $.expression, ")"),

    unary_expression: ($) =>
      choice(
        prec(
          PREC.not,
          seq(field("operator", choice("not", "defined")), field("operand", $.expression)),
        ),
        prec(PREC.unary, seq(field("operator", "-"), field("operand", $.expression))),
      ),

    binary_expression: ($) => {
      /** @param {RuleOrLiteral} operator @param {RuleOrLiteral} right */
      const operation = (operator, right) =>
        seq(field("left", $.expression), field("operator", operator), field("right", right));
      return choice(
        prec.left(PREC.or, operation("or", $.expression)),
        prec.left(PREC.and, operation("and", $.expression)),
        prec.left(
          PREC.compare,
          operation(choice("==", "!=", "<", "<=", ">", ">=", ...COMPARE_WORDS), $.expression),
        ),
        prec.left(PREC.compare, operation("in", choice($.expression, $.range))),
        prec.left(PREC.sum, operation(choice("+", "-"), $.expression)),
        prec.left(PREC.product, operation(choice("*", "\\"), $.expression)),
        prec.right(PREC.fallback, operation("??", $.expression)),
      );
    },

    range: ($) => seq("(", field("low", $.expression), "..", field("high", $.expression), ")"),

    list: ($) => seq("[", optional(commaSep1($.expression)), "]"),

    list_comprehension: ($) =>
      seq(
        "[",
        field("value", $.expression),
        "for",
        field("variable", $.identifier),
        "in",
        field("source", $.expression),
        optional(seq("where", field("filter", $.expression))),
        "]",
      ),

    // Paths.

    _path: ($) =>
      choice(
        $.identifier,
        $.builtin,
        $.field_expression,
        $.index_expression,
        $.call_expression,
      ),

    builtin: (_) => choice("entry", "page", "log"),

    field_expression: ($) =>
      prec(
        PREC.postfix,
        seq(
          field("object", $._path),
          ".",
          field("field", alias(reserved("field", $.identifier), $.field_identifier)),
        ),
      ),

    index_expression: ($) =>
      prec(
        PREC.postfix,
        seq(field("object", $._path), "[", field("index", $.expression), "]"),
      ),

    call_expression: ($) =>
      prec(
        PREC.postfix,
        seq(
          field("function", choice($.identifier, $.builtin, $.field_expression)),
          field("arguments", $.arguments),
        ),
      ),

    arguments: ($) => seq("(", optional(commaSep1($.expression)), ")"),

    // Patterns in expressions.

    pattern_test: ($) =>
      prec.right(
        PREC.unary,
        seq(
          field("pattern", $.pattern_identifier),
          optional($._target),
          optional(seq("at", field("offset", choice($.expression, $.range)))),
        ),
      ),

    match_count: ($) =>
      prec.right(PREC.unary, seq(field("pattern", $.count_identifier), optional($._target))),

    match_offset: ($) => seq(field("pattern", $.offset_identifier), optional($._match_index)),

    match_length: ($) => seq(field("pattern", $.length_identifier), optional($._match_index)),

    _match_index: ($) => seq("[", field("index", $.expression), "]"),

    // After a pattern, `in` always names a place to search.
    _target: ($) => prec(PREC.unary, seq("in", field("target", $._path))),

    of_expression: ($) =>
      prec.right(
        PREC.unary,
        seq(
          field("quantifier", $.quantifier),
          "of",
          field("patterns", $.pattern_set),
          optional($._target),
        ),
      ),

    quantifier: ($) => choice("any", "all", "none", $.number, $.percentage),

    percentage: ($) => seq($.number, "%"),

    pattern_set: ($) =>
      choice(
        "them",
        seq("(", commaSep1(choice($.pattern_identifier, $.pattern_wildcard)), ")"),
      ),

    // Loops, sequences and `with`.

    for_expression: ($) =>
      seq(
        "for",
        field("quantifier", $.quantifier),
        choice(
          seq("of", field("patterns", $.pattern_set)),
          seq(
            commaSep1(field("variable", $.identifier)),
            "in",
            field("source", choice($.expression, $.range)),
          ),
        ),
        ":",
        field("body", $.parenthesized_expression),
      ),

    sequence_expression: ($) =>
      prec.right(
        PREC.within,
        seq(
          field("step", $.identifier),
          repeat1(seq("->", field("step", $.identifier))),
          optional(seq("within", field("within", $.expression))),
        ),
      ),

    with_expression: ($) =>
      seq("with", commaSep1($.binding), ":", field("body", $.parenthesized_expression)),

    binding: ($) => seq(field("name", $.identifier), "=", field("value", $.expression)),

    // Literals.

    string: ($) =>
      seq(
        '"',
        repeat(
          choice(
            alias(token.immediate(prec(1, /[^"\\\n]+/)), $.string_content),
            $.escape_sequence,
          ),
        ),
        token.immediate('"'),
      ),

    escape_sequence: (_) => token.immediate(/\\(["\\nrt]|x[0-9A-Fa-f]{2}|u\{[0-9A-Fa-f]+\})/),

    // `//` and `/*` start comments, so a regular expression cannot start with `/` or `*`.
    regex: ($) =>
      seq(
        "/",
        field(
          "pattern",
          alias(
            token.immediate(prec(1, /([^\/*\\\n]|\\[^\n])([^\/\\\n]|\\[^\n])*/)),
            $.regex_pattern,
          ),
        ),
        token.immediate("/"),
        optional(field("flags", alias(token.immediate(/[ism]+/), $.regex_flags))),
      ),

    byte_pattern: ($) => seq("{", repeat1($._byte_item), "}"),

    _byte_item: ($) => choice($.byte, $.byte_jump, $.byte_alternatives),

    byte: (_) => /~?[0-9A-Fa-f?]{2}/,

    byte_jump: (_) => /\[[0-9\s]+(-[0-9\s]+)?\]/,

    byte_alternatives: ($) =>
      seq("(", repeat1($._byte_item), repeat(seq("|", repeat1($._byte_item))), ")"),

    number: (_) => /0x[0-9A-Fa-f]+|[0-9]+(\.[0-9]+)?(ms|s|m|h|d|KB|MB)?/,

    boolean: (_) => choice("true", "false"),

    identifier: (_) => /[A-Za-z_][A-Za-z0-9_]*/,

    pattern_identifier: (_) => /\$[A-Za-z0-9_]*/,

    pattern_wildcard: (_) => /\$[A-Za-z0-9_]*\*/,

    count_identifier: (_) => /#[A-Za-z0-9_]*/,

    offset_identifier: (_) => /@[A-Za-z0-9_]*/,

    length_identifier: (_) => /![A-Za-z0-9_]*/,

    comment: (_) => token(choice(/\/\/[^\n]*/, /\/\*[^*]*\*+([^\/*][^*]*\*+)*\//)),
  },
});
