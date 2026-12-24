#!/bin/sh
# Parses the rules of a HARK checkout: every valid one must parse, and the one with
# syntax errors must not.
#
# Usage: scripts/check-hark.sh ../hark
set -eu
hark=$(cd "$1" && pwd)
cd "$(dirname "$0")/.."

tree-sitter parse --quiet --grammar-path . \
  "$hark"/rules/*.hark "$hark"/conformance/level*/*/rule.hark

if tree-sitter parse --quiet --grammar-path . \
  "$hark/conformance/errors/syntax/rule.hark" > /dev/null; then
  echo "conformance/errors/syntax parsed without an error" >&2
  exit 1
fi
