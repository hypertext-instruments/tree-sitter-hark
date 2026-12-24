#!/bin/sh
# Writes editors/helix from queries, which use other names for the same things.
set -eu
cd "$(dirname "$0")/.."

sed -E '
  s/@keyword\.import/@keyword.control.import/
  s/@keyword\.modifier/@keyword.storage.modifier/
  s/@keyword\.repeat/@keyword.control.repeat/
  s/@property/@variable.other.member/
  s/@function\.call/@function/
  s/@function\.method\.call/@function.method/
  s/@number/@constant.numeric/
  s/@boolean/@constant.builtin.boolean/
  s/@string\.escape/@constant.character.escape/
  s/@character\.special/@string.special/
' queries/highlights.scm > editors/helix/highlights.scm
cp queries/injections.scm editors/helix/injections.scm
