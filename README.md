# tree-sitter-hark

A [Tree-sitter](https://tree-sitter.github.io) grammar for
[HARK](https://github.com/hypertext-instruments/hark), a rule language for matching HAR files.
It gives editors syntax highlighting and folding for `.hark` files.

It follows HARK 0.1, which is a draft, so node names may still change.

## Neovim

Needs Neovim 0.12 or newer, the [`tree-sitter`](https://github.com/tree-sitter/tree-sitter/releases)
command and a C compiler. In every setup, tell Neovim about the file type and turn on
highlighting, for example in `init.lua`:

```lua
vim.filetype.add({ extension = { hark = "hark" } })
vim.api.nvim_create_autocmd("FileType", {
  pattern = "hark",
  callback = function()
    vim.treesitter.start()
    vim.bo.commentstring = "// %s"
  end,
})
```

Then install the parser in one of two ways.

**With [nvim-treesitter](https://github.com/nvim-treesitter/nvim-treesitter)** (its `main`
branch), add this to `init.lua`, restart, and run `:TSInstall hark`:

```lua
vim.api.nvim_create_autocmd("User", {
  pattern = "TSUpdate",
  callback = function()
    require("nvim-treesitter.parsers").hark = {
      install_info = {
        url = "https://github.com/hypertext-instruments/tree-sitter-hark",
        queries = "queries",
      },
    }
  end,
})
```

**Without a plugin**, build it from a clone:

```bash
git clone https://github.com/hypertext-instruments/tree-sitter-hark
cd tree-sitter-hark
site=~/.local/share/nvim/site
mkdir -p "$site/parser" "$site/queries/hark"
tree-sitter build -o "$site/parser/hark.so"
cp queries/*.scm "$site/queries/hark/"
```

To fold by section, also set `vim.wo.foldmethod = "expr"` and
`vim.wo.foldexpr = "v:lua.vim.treesitter.foldexpr()"` in the callback.

For errors, warnings and formatting, set up HARK's
[language server](https://github.com/hypertext-instruments/hark/blob/main/crates/hark-lsp/README.md#neovim)
too.

## Helix

Add this to `~/.config/helix/languages.toml`, with the first line at the very top of the file:

```toml
use-grammars = { only = ["hark"] }

[[language]]
name = "hark"
scope = "source.hark"
file-types = ["hark"]
comment-token = "//"
block-comment-tokens = { start = "/*", end = "*/" }
indent = { tab-width = 2, unit = "  " }

[[grammar]]
name = "hark"
source = { git = "https://github.com/hypertext-instruments/tree-sitter-hark", rev = "main" }
```

The first line keeps the commands below from downloading the grammars of all other languages,
which Helix already has.

Helix keeps its queries apart from the grammar, under its own names. From a clone of this
repository:

```bash
mkdir -p ~/.config/helix/runtime/queries/hark
cp editors/helix/*.scm ~/.config/helix/runtime/queries/hark/
hx --grammar fetch
hx --grammar build
```

`hx --health hark` shows whether it worked. On some systems, such as Arch Linux, the command is
`helix` and not `hx`.

For errors, warnings and formatting when saving, use HARK's
[language server](https://github.com/hypertext-instruments/hark/blob/main/crates/hark-lsp/README.md)
too. It is part of the `hark` command, version 0.2.0 or newer:

```bash
cargo install --locked hark-cli
```

In `languages.toml`, add the server, and the last two lines here to the `[[language]]` from above:

```toml
[language-server.hark]
command = "hark"
args = ["lsp"]

[[language]]
name = "hark"
# ...
language-servers = ["hark"]
auto-format = true
```

## Zed

Install the [zed-hark](https://github.com/hypertext-instruments/zed-hark) extension.

## Development

Needs the [`tree-sitter`](https://github.com/tree-sitter/tree-sitter/releases) command, in the
version that `.github/workflows/ci.yml` names, and Node.

```bash
tree-sitter generate           # Write src/ from grammar.js
tree-sitter test               # Run test/corpus and test/highlight
scripts/helix-queries.sh       # Write editors/helix from queries
scripts/check-hark.sh ../hark  # Parse the rules of a HARK checkout
```

Commit `src/` and `editors/helix/` with the change that alters them. Editors build from `src/`,
and CI fails if either is out of date.

| Path             | Contents                                                   |
| ---------------- | ---------------------------------------------------------- |
| `grammar.js`     | The grammar. Everything in `src/` is generated from it.    |
| `queries/`       | Highlighting, folding, and regular expressions in rules    |
| `editors/helix/` | The same highlighting, generated with Helix's names        |
| `test/`          | Rules with the trees and the highlighting they should give |

The grammar MUST accept every file that HARK accepts. It MAY accept more, since an editor
shows files that are still being written. CI checks it against the rules of the HARK release
it follows and, once a week, against HARK's `main`.

## License

[MIT](LICENSE)
