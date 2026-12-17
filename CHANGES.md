# Release 0.6.1 unreleased

* Start supervised web servers with Java `claferc` and `clafersg` version checks, without invoking `clafer` or `claferIG`. Missing or failing tools prevent startup; the launcher resolves the application beside its shared submodule, handles paths with spaces and explicitly watches the server directory.

* Compile web-tool models and check the compiler version with Java `claferc` by default. The server configuration can explicitly select a legacy compiler with `"compiler": "clafer"`; the same executable is used for both checks and compilation. The installed `claferc.jar` runs directly with Java on Windows and Unix. Source-based solver backends and import restrictions are preserved.
