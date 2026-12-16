// Test the shared version probe and compilation path without starting a web server.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');

function platform(config = {}, javaBundle = false) {
    const spawned = [];
    const session = { windowKey: 'session', folder: '/models with spaces', file: '/models with spaces/model',
        urlFile: 'https://example.org/source.cfr' };
    const formats = { formats: [{ id: 'clafer_source', compiler_mode: 'none', compiler_args: [], file_suffix: '.cfr' }, { id: 'html', compiler_mode: 'HTML', compiler_args: ['--self-contained'],
        file_suffix: '.html', shows_compilation_errors: 'true', display_element: 'iframe' }] };
    function spawn(file, args, options) {
        const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
        spawned.push({ file, args: Array.from(args), options, child });
        return child;
    }
    let core;
    function load(file) {
        const module = { exports: {} };
        const context = { module, console: { log() {} }, process: { ...process, env: { ...process.env, PATH: javaBundle ? '/compiler tools' : '' } }, setTimeout, clearTimeout,
            __dirname: '/application/commons', require: (name) => {
                if (name === './../config.json') return config;
                if (name === './../Formats/formats.json') return formats;
                if (name === './../Backends/backends.json') return { backends: [] };
                if (name === './../package.json') return { name: 'test', version: '0.6.1' };
                if (name === './../includes.json') return {};
                if (name === './core_lib') return core;
                if (name === 'child_process') return { spawn };
                if (name === 'fs') return { ...fs, readdirSync: () => [], existsSync: (file) => javaBundle && file === '/compiler tools/claferc.jar', statSync: () => ({ isFile: () => true }) };
                if (name === 'express' || name === 'multer' || name === 'express-rate-limit') return {};
                return require(name);
            } };
        vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), context);
        return module.exports;
    }
    core = load('core_lib.js');
    core.getProcess = () => session;
    const common = load('common_lib.js');
    return { core, common, spawned };
}

for (const compiler of [undefined, 'clafer', '/tools with spaces/claferc']) {
    test(`compiler ${compiler || 'default'} is used for both version checks and compilation`, () => {
        const p = platform(compiler ? { compiler } : {});
        p.core.addDependency('clafer', ['-V'], 'Clafer Compiler', true);
        p.core.addDependency('java', ['-version'], 'Java', true);
        p.core.runWithDependencyCheck(() => {});
        p.common.runClaferCompiler('session', [], ['/models with spaces/model.cfr'], () => {});
        assert.equal(p.spawned[0].file, compiler || 'claferc');
        assert.deepEqual(p.spawned[0].args, ['-V']);
        assert.equal(p.spawned[1].file, 'java');
        const compile = p.spawned[2];
        assert.equal(compile.file, p.spawned[0].file);
        assert.equal(compile.options.cwd, '/models with spaces');
        assert.deepEqual(compile.args, ['--public-imports', '--import-root=/models with spaces',
            '--import-root=/application/Examples', '--import-base=https://example.org/source.cfr',
            'model.cfr', '-m', 'HTML', '--self-contained']);
    });
}

test('the Java bundle bypasses platform launchers for both compiler calls', () => {
    const p = platform({}, true);
    p.core.addDependency('clafer', ['-V'], 'Clafer Compiler', true);
    p.core.runWithDependencyCheck(() => {});
    p.common.runClaferCompiler('session', [], ['/models with spaces/model.cfr'], () => {});
    assert.equal(p.spawned[0].file, 'java');
    assert.deepEqual(p.spawned[0].args, ['-jar', '/compiler tools/claferc.jar', '-V']);
    assert.equal(p.spawned[1].file, 'java');
    assert.deepEqual(p.spawned[1].args.slice(0, 2), ['-jar', '/compiler tools/claferc.jar']);
    assert.equal(p.spawned[1].options.shell, undefined);
});
