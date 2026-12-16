# Release 0.6.1 unreleased

* Compile web-tool models and check the compiler version with Java `claferc` by default. The server configuration can explicitly select a legacy compiler with `"compiler": "clafer"`; the same executable is used for both checks and compilation. The installed `claferc.jar` runs directly with Java on Windows and Unix. Source-based solver backends and import restrictions are preserved.
