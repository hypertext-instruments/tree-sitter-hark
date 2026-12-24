; Where two patterns match the same text, the later one wins.

(identifier) @variable
(builtin) @variable.builtin
(field_identifier) @variable.other.member

; Constants are written in capitals by convention.
((identifier) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]+$"))

(const_declaration name: (identifier) @constant)
(external_declaration name: (identifier) @constant)
(rule_declaration name: (identifier) @type)
; A rule that follows an unfinished one may not be recognized as a whole.
(ERROR "rule" . (identifier) @type)
(tag) @label
(meta_entry name: (identifier) @variable.other.member)
(set_definition name: (identifier) @variable)

(call_expression function: (identifier) @function)
(call_expression
  function: (field_expression field: (field_identifier) @function.method))

[
  (pattern_identifier)
  (pattern_wildcard)
  (count_identifier)
  (offset_identifier)
  (length_identifier)
] @variable.parameter

[
  "rule"
  "const"
  "external"
  "meta"
  "scope"
  "patterns"
  "select"
  "condition"
  "with"
] @keyword

["include" "import"] @keyword.control.import

(rule_declaration ["private" "global"] @keyword.storage.modifier)
(modifier) @attribute

["for" "where"] @keyword.control.repeat

(quantifier ["any" "all" "none"] @keyword.control.repeat)
(pattern_set "them" @variable.builtin)

[
  "and"
  "or"
  "not"
  "defined"
  "in"
  "of"
  "at"
  "within"
  "matches"
  "contains"
  "icontains"
  "startswith"
  "istartswith"
  "endswith"
  "iendswith"
  "iequals"
] @keyword.operator

["=" "==" "!=" "<" "<=" ">" ">=" "+" "-" "*" "\\" "??" "->" ".." "%" "|"] @operator

["(" ")" "[" "]" "{" "}"] @punctuation.bracket
["," "." ":"] @punctuation.delimiter

(type) @type.builtin
(scope) @constant.builtin

(number) @constant.numeric
(boolean) @constant.builtin.boolean
(string) @string
(escape_sequence) @constant.character.escape
(regex) @string.regexp
(regex_flags) @string.special
(byte) @constant.numeric
(byte_jump) @string.special

(comment) @comment
