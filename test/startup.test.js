// Run the actual Unix startup script; only the tool/supervisor process boundaries are fixtures.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const unix = { skip: process.platform === 'win32' ? 'start.sh is a Unix launcher' : false };

async function fixture(t, { missing, fail, noEntry } = {}) {
    const root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'Clafer startup & spaces ')));
    t.after(() => fs.rm(root, { recursive: true, force: true }));
    const server = path.join(root, 'Server');
    const commons = path.join(server, 'commons');
    const bin = path.join(root, 'tools');
    await fs.mkdir(commons, { recursive: true }); await fs.mkdir(bin);
    await fs.copyFile(path.join(__dirname, '..', 'start.sh'), path.join(commons, 'start.sh'));
    await fs.mkdir(path.join(server, 'ignored.js'));
    if (!noEntry) await fs.writeFile(path.join(server, 'server with spaces.js'), '// application entry\n');
    const calls = path.join(root, 'calls');
    const launched = path.join(root, 'launched.json');
    const env = { ...process.env, PATH: bin, STARTUP_CALLS: calls,
        STARTUP_FAIL: fail || '', STARTUP_NODE: process.execPath, STARTUP_LAUNCHED: launched };
    // These are the only system commands needed by the launcher and optional real Java wrappers.
    for (const name of ['dirname', 'nohup', 'readlink', 'uname', 'sh', 'java']) {
        const found = spawnSync('/bin/sh', ['-c', 'command -v "$1"', 'lookup', name], { encoding: 'utf8' });
        if (found.status === 0) await fs.symlink(found.stdout.trim(), path.join(bin, name));
    }
    async function script(name, text) { await fs.writeFile(path.join(bin, name), '#!/bin/sh\n' + text, { mode: 0o755 }); }
    for (const name of ['clafer', 'claferIG']) {
        await script(name, 'printf "%s\\n" "' + name + '" >> "$STARTUP_CALLS"\nexit 86\n');
        assert.equal(spawnSync(path.join(bin, name), [], { env }).status, 86);
    }
    await fs.unlink(calls); // Positive controls must not count as startup calls.
    for (const name of ['claferc', 'clafersg']) {
        if (name === missing) continue;
        await script(name, 'printf "%s\\n" "' + name + '" >> "$STARTUP_CALLS"\n'
            + '[ "$STARTUP_FAIL" != "' + name + '" ] || exit 41\n'
            + 'if [ -n "${CLAFER_STARTUP_TEST_TOOLS:-}" ]; then exec "$CLAFER_STARTUP_TEST_TOOLS/' + name + '" "$@"; fi\n'
            + '[ "$#" = 1 ] && [ "$1" = --version ] || exit 42\n'
            + 'printf "%s\\n" "' + name + ' test version"\n');
    }
    const recorder = path.join(root, 'supervisor.cjs');
    await fs.writeFile(recorder, 'const fs=require("node:fs"), file=process.env.STARTUP_LAUNCHED; fs.writeSync(1, "supervisor launched\\n"); fs.writeFileSync(file+".tmp", JSON.stringify({cwd:process.cwd(),args:process.argv.slice(2)})); fs.renameSync(file+".tmp", file);');
    env.STARTUP_RECORDER = recorder;
    if (missing !== 'supervisor') await script('supervisor', 'exec "$STARTUP_NODE" "$STARTUP_RECORDER" "$@"\n');
    function start({ direct = false } = {}) {
        return direct
            ? spawnSync('./start.sh', [], { cwd: commons, env, encoding: 'utf8', timeout: 30000 })
            : spawnSync('/bin/sh', [path.join(commons, 'start.sh')], { cwd: root, env, encoding: 'utf8', timeout: 30000 });
    }
    async function waitForLaunch() {
        const deadline = Date.now() + 10000;
        while (Date.now() < deadline) {
            try { return JSON.parse(await fs.readFile(launched, 'utf8')); }
            catch (e) { if (e.code !== 'ENOENT') throw e; }
            await delay(25);
        }
        assert.fail('Supervisor never started');
    }
    async function recorded() {
        return fs.readFile(calls, 'utf8').then(s => s.trim().split('\n'), e => { if (e.code === 'ENOENT') return []; throw e; });
    }
    return { start, waitForLaunch, recorded, launched, root, server, commons };
}

test('startup checks Java tools and starts the server without either retired executable', unix, async t => {
    const f = await fixture(t);
    await fs.writeFile(path.join(f.server, 'nohup.out'), 'previous log\n');
    const result = f.start();
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const launch = await f.waitForLaunch();
    assert.equal(launch.cwd, f.server);
    assert.deepEqual(launch.args, ['-w', '.', '-p60000', 'server with spaces.js']);
    assert.deepEqual(await f.recorded(), ['claferc', 'clafersg']);
    assert.equal(await fs.readFile(path.join(f.server, 'nohup.out'), 'utf8'), 'previous log\nsupervisor launched\n');
    await assert.rejects(fs.access(path.join(f.root, 'nohup.out')), { code: 'ENOENT' });
    await assert.rejects(fs.access(path.join(f.commons, 'nohup.out')), { code: 'ENOENT' });
});

test('direct execution from commons preserves executable launcher behavior', unix, async t => {
    const f = await fixture(t);
    const result = f.start({ direct: true });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const launch = await f.waitForLaunch();
    assert.equal(launch.cwd, f.server);
    assert.deepEqual(launch.args, ['-w', '.', '-p60000', 'server with spaces.js']);
    assert.deepEqual(await f.recorded(), ['claferc', 'clafersg']);
    assert.equal(await fs.readFile(path.join(f.server, 'nohup.out'), 'utf8'), 'supervisor launched\n');
});

for (const missing of ['claferc', 'clafersg', 'supervisor']) {
    test('missing ' + missing + ' prevents background startup', unix, async t => {
        const f = await fixture(t, { missing });
        const result = f.start();
        assert.notEqual(result.status, 0, result.stdout + result.stderr);
        await assert.rejects(fs.access(f.launched), { code: 'ENOENT' });
        const expected = missing === 'claferc' ? [] : missing === 'clafersg' ? ['claferc'] : ['claferc', 'clafersg'];
        assert.deepEqual(await f.recorded(), expected);
    });
}
for (const fail of ['claferc', 'clafersg']) {
    test('failed ' + fail + ' version check prevents background startup', unix, async t => {
        const f = await fixture(t, { fail });
        assert.equal(f.start().status, 41);
        await assert.rejects(fs.access(f.launched), { code: 'ENOENT' });
        assert.deepEqual(await f.recorded(), fail === 'claferc' ? ['claferc'] : ['claferc', 'clafersg']);
    });
}
test('missing application entry point is an error', unix, async t => {
    const f = await fixture(t, { noEntry: true });
    const result = f.start();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /No server JavaScript entry point/);
    await assert.rejects(fs.access(f.launched), { code: 'ENOENT' });
    assert.deepEqual(await f.recorded(), ['claferc', 'clafersg']);
});
