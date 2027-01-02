ClaferToolsUICommonPlatform
===========================

##### v0.7.1

A superset platform used as a submodule by all the three Clafer Web Tools: [ClaferIDE](https://github.com/gsdlab/ClaferIDE), [ClaferMooVisualizer](https://github.com/gsdlab/ClaferMooVisualizer) and [ClaferConfigurator](https://github.com/gsdlab/ClaferConfigurator).

Contributors
------------

* [Alexandr Murashkin](https://gsd.uwaterloo.ca/amurashk.html). Original developer.
* [Michał Antkiewicz](https://uwaterloo.ca/waterloo-intelligent-systems-engineering-lab/profiles/michal-antkiewicz). Requirements, development, architecture, testing.
* [Kacper Bąk](https://kacper.me/). Developer. Migration to the Java compiler and solver, browser tests.
* [Eldar Khalilov](https://gsd.uwaterloo.ca/ekhalilov.html). Developer. Upgrade to 0.4.2 (replace XML with JSON, test suites).

Installation
------------

### Platform

The platform should be installed as a Git submodule into `Server/commons` folder of [ClaferIDE](https://github.com/gsdlab/ClaferIDE), [ClaferMooVisualizer](https://github.com/gsdlab/ClaferMooVisualizer) and [ClaferConfigurator](https://github.com/gsdlab/ClaferConfigurator).

* in the root folder of the host project, execute

```
git submodule init
git submodule update
git submodule foreach git checkout master
```

When working with a branch other then `master`, you need to checkout that branch in the last command above.

Now, in the host project's source files, you can use the capabilities, components and functions of the platform. See files named `Server/Client/configuration.js` of the three listed projects as examples.

### Backends

This installation procedure applies to all three web tools, which use the same backends installed into some location `<bin>` found on `PATH`.

* Getting Binaries

Binary distributions of Clafer Tools for Windows, macOS, and Linux can be downloaded from [Clafer Tools - Binary Distributions](https://wiselab.uwaterloo.ca/clafer-tools-binary-distributions). They contain the compiler `claferc` and the instance generator `clafersg`, and require Java 21 or later.

The fastest way is to unzip a binary distribution into the folder `<bin>`.

* Optionally, install [ClaferIG](https://github.com/gsdlab/claferIG) following the installation instructions into `<bin>`; the default backends do not need it.

* Instead of using a binary distribution, `claferc` and [clafersg](https://github.com/gsdlab/clafer-java) can be built from source (from the repository clafer-java, formerly chocosolver) following the installation instructions into `<bin>`.

Upgrading to the latest platform
--------------------------------

* in your project folder, execute
    * `git submodule foreach git pull`

The changes will be pulled and merged into your local repository.

Commiting changes made to the platform
--------------------------------

If you make changes to the files in `Server/commons` folder, you can save them into the platform.

* in your project folder, execute
    * `git submodule foreach add <filename>`
    * `git submodule foreach commit -m "<message>"`
    * `git submodule foreach push`

After that, your chagnes to the platform will be saved online. Then, you can propagate changes to the rest of the tools by following the [Upgrading to the latest platform](#upgrading-to-the-latest-platform) steps described above.

### Important: Branches must correspond

All related projects are following the *simultaneous release model*.
Releases are tagged with the same version number in the repositories of all the tools, and the branch `master`
contains the latest release and the changes made since.
When building the tools, check out the same release tag in all the repositories, or `master` in all of them.
The releases are guaranteed to work well together.

Tests
-----

The tests in `test/` load the client code into a page simulated by [jsdom](https://github.com/jsdom/jsdom), with the jQuery and d3 of the tool. In the `Server` folder of a tool, after `npm install`:

```
npm test
```

Need help?
==========

* Visit [language's website](http://clafer.org).
* Report issues to [issue tracker](https://github.com/gsdlab/ClaferToolsUICommonPlatform/issues)

## Compiler selection (0.6.1)

The shared platform uses Java `claferc` for both the compiler version check and every compilation run. Install the Clafer Tools 0.7.1 Java bundle, including uppercase `HTML` mode support used by ClaferIDE, and put its launchers on `PATH`. Updating this shared submodule is required in ClaferIDE, ClaferConfigurator and ClaferMooVisualizer.

A server's `config.json` can set `"compiler": "clafer"` for an older Haskell installation, or supply another compiler executable path. The default is `claferc`; a missing compiler is reported rather than silently switching implementations. The existing `addDependency("clafer", ...)` registration identifies the compiler dependency and uses the configured executable.

The web tools already pass the source `.cfr` directly to `clafersg`, including the optimizer, so their default pipelines need no JavaScript export. The optional `claferIG` backends still require their existing installation; their migration is separate.

## Supervised startup (Unix)

The shared `start.sh` checks `claferc --version` and `clafersg --version`, then starts the application's JavaScript server with Node Supervisor. Put the Java bundle launchers and `supervisor` on `PATH`. Neither `clafer` nor `claferIG` is probed. A failed tool check, missing Supervisor or missing server entry point stops startup.

The launcher finds the server beside its `commons` directory regardless of the caller's working directory, watches that server directory and writes its output to `Server/nohup.out`. Each application's `commons` submodule must include this change.

Run the startup contract and compiler-selection checks with `node --test test/startup.test.js test/compiler.test.js`. To exercise installed Java launchers as well, set `CLAFER_STARTUP_TEST_TOOLS` to an extracted Java bundle. The startup tests replace Supervisor with a recorder and block both retired executables.
