# Release 0.6.1 unreleased

* A failed output of its own compiler run, e.g., Alloy's for a model with decimals, reals or doubles, is labelled `The <run> output is not available:` in the compiler messages, after the successful compilation, instead of reading as a compilation error.

* A backend's `set_int_scope` can be `"static_only": true`: its maximum integer is then not passed for a temporal model, e.g., Choco's 127 of `clafersg (auto)`, which would make Alloy solve traces with 8-bit integers.

* Start supervised web servers with Java `claferc` and `clafersg` version checks, without invoking `clafer` or `claferIG`. Missing or failing tools prevent startup; the launcher resolves the application beside its shared submodule, handles paths with spaces and explicitly watches the server directory.

* Compile web-tool models and check the compiler version with Java `claferc` by default. The server configuration can explicitly select a legacy compiler with `"compiler": "clafer"`; the same executable is used for both checks and compilation. The installed `claferc.jar` runs directly with Java on Windows and Unix. Source-based solver backends and import restrictions are preserved.
