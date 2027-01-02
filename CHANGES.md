# Release 0.7.1, Unreleased

* For Clafer 0.7.1.

* Links point to the Java tools' renamed repository, [gsdlab/clafer-java](https://github.com/gsdlab/clafer-java) (formerly gsdlab/chocosolver).

* README: the current version, binary distributions and contributors, and release tags instead of the former branch `develop`.

* The default branch is now `main` instead of `master`.

# Release 0.7.0, Dec 31, 2026

* Recognize `real`, `double`, and `bv<N>` bitvector attributes as numeric fields for objective ranges, sorting, and filtering while preserving exact numeric/rational tokens in table display. Read `bv` JSON values via their unsigned representation and fall back to JSON text for unknown primitive value objects.

* Read structured `clafersg --json` instances using explicit declaration UIDs for feature and objective lookup. Keep qualified instance identities and reference targets separate, accept legacy text and JSON alongside new output, preserve exact values in selected-instance exports, and handle XML characters without changing string values. Supports the coordinated instance naming update in [chocosolver#152](https://github.com/gsdlab/chocosolver/issues/152).

# Release 0.6.1, Dec 22, 2026

* The instance converter removes the REPL prompts `Choco> `, `Alloy> ` and `Z3> ` of clafersg and claferIG, which replace `ClaferChocoIG> `, `claferIG> ` and `ClaferZ3IG> `; it removes those too, for the tools before 0.6.1.

* The instances' values are read from claferIG's text, which clafersg's Alloy and Z3 backends show (`cost$1 -> 3`), as well as from Choco's (`cost -> int = 3`): the tools' quality values of Alloy's and Z3's variants were empty. A real that Z3 shows as an exact fraction, e.g., `1/3`, is read as a number.

* A failed output of its own compiler run, e.g., Alloy's for a model with decimals, reals or doubles, is labelled `The <run> output is not available:` in the compiler messages, after the successful compilation, instead of reading as a compilation error.

* A backend's `set_int_scope` can be `"static_only": true`: its maximum integer is then not passed for a temporal model, e.g., Choco's 127 of `clafersg (auto)`, which would make Alloy solve traces with 8-bit integers.

* Start supervised web servers with Java `claferc` and `clafersg` version checks, without invoking `clafer` or `claferIG`. Missing or failing tools prevent startup; the launcher resolves the application beside its shared submodule, handles paths with spaces and explicitly watches the server directory.

* Compile web-tool models and check the compiler version with Java `claferc` by default. The server configuration can explicitly select a legacy compiler with `"compiler": "clafer"`; the same executable is used for both checks and compilation. The installed `claferc.jar` runs directly with Java on Windows and Unix. Source-based solver backends and import restrictions are preserved.
