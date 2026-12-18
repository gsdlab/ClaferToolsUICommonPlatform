// The values of the instances as the tools read them from clafersg's text: Choco's (cost -> int = 3)
// and claferIG's, which the Alloy and Z3 backends print (cost$1 -> 3, weight$2 -> 49/5). Run with
// `npm test` in a tool's Server folder (jsdom is a dev dependency).
"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const client = path.join(__dirname, "..", "Client");

function page() {
    const window = new JSDOM("<!DOCTYPE html>", { runScripts: "outside-only" }).window;
    // as the tools serve them, from node_modules
    for (const lib of ["jquery", "d3"])
        window.eval(fs.readFileSync(require.resolve(lib), "utf8"));
    for (const file of ["init.js", "model/xml_helper.js", "model/instance_converter.js", "model/instance_processor.js"])
        window.eval(fs.readFileSync(path.join(client, file), "utf8"));
    return window;
}

// the values of the given paths of the clafers, by instance
function values(text, paths) {
    const window = page();
    const xml = new window.InstanceConverter(text).convertFromClaferMooOutputToXML();
    const processor = new window.InstanceProcessor(xml);
    const out = [];
    for (let i = 1; i <= processor.getInstanceCount(); i++)
        out.push(paths.map(p => processor.getFieldValue(i, ["root"].concat(p), "int")));
    return out;
}

function instance(n, body) {
    return `=== Instance ${n} Begin ===\n\n${body}\n--- Instance ${n} End ---\n\n`;
}

const paths = [["aBike", "total"], ["aBike", "Bike__weight"], ["aBike", "Frame", "cost"]];

test("Choco's values follow =", () => {
    const text = instance(1, "aBike : Bike \n  Frame : Feature \n    cost -> decimal = 250.0 \n"
        + "    Feature__weight -> decimal = 9.8 \n  total -> decimal = 282.5 \n  Bike__weight -> decimal = 9.8 \n");
    assert.deepStrictEqual(values(text, paths), [[282.5, 9.8, 250]]);
});

test("claferIG's values follow ->, and fractions are numbers", () => {
    const text = instance(1, "aBike$1 : Bike\n  Frame$1 : Feature\n    cost$1 -> 250\n    Feature__weight$1 -> 49/5\n"
        + "  total$1 -> 565/2\n  Bike__weight$2 -> 49/5\n")
        + "Z3> " + instance(2, "aBike$1 : Bike\n  Frame$1 : Feature\n    cost$1 -> -1/4\n"
        + "    Feature__weight$1 -> 11\n  total$1 -> 1.5\n  Bike__weight$2 -> 11\n");
    // the converter removes the prompt before the second instance
    assert.deepStrictEqual(values(text, paths), [[282.5, 9.8, 250], [1.5, 11, -0.25]]);
    // and the prompts of clafersg and claferIG before 0.6.1
    assert.deepStrictEqual(values(text.replace("Z3> ", "ClaferZ3IG> "), paths), [[282.5, 9.8, 250], [1.5, 11, -0.25]]);
});

test("a super clafer and a reference are not values", () => {
    const window = page();
    const xml = new window.InstanceConverter(instance(1, "A$1 : Base -> 3\nB$1\n  r$1 -> A$1\nC \n  r -> A = A \n"))
        .convertFromClaferMooOutputToXML();
    const processor = new window.InstanceProcessor(xml);
    assert.strictEqual(processor.getFieldValue(1, ["root", "A"], "int"), 3);
    assert.strictEqual(processor.getFieldValue(1, ["root", "B", "r"], "string"), "A$1");
    assert.strictEqual(processor.getFieldValue(1, ["root", "C", "r"], "string"), "A");
    const supers = [...new window.DOMParser().parseFromString(xml, "text/xml").getElementsByTagName("super")].map(s => s.textContent);
    assert.deepStrictEqual(supers, ["clafer", "Base", "", "", "", ""]);
});

test("a fraction is a number", () => {
    const { InstanceProcessor } = page();
    assert.strictEqual(InstanceProcessor.number("49/5"), 9.8);
    assert.strictEqual(InstanceProcessor.number(" -1/3 "), -1 / 3);
    assert.strictEqual(InstanceProcessor.number("2.5"), 2.5);
    assert.ok(Number.isNaN(InstanceProcessor.number("(root-obj (+ (^ x 2) (- 2)) 2)")));
});
