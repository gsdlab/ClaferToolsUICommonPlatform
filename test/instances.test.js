// The values of the instances as the tools read them from clafersg's text: Choco-solver's (cost -> int = 3)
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

test("Choco-solver's values follow =", () => {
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

function jsonNode(uid, declarationUid, value, elements = []) {
    return { uid, declarationUid, ident: declarationUid, value, elements };
}
function jsonInstance(elements) { return JSON.stringify({formatVersion: 2, elements}) + "\n"; }

test("JSON uses declaration metadata for quality lookup and keeps qualified identities", () => {
    const text = jsonInstance([jsonNode("aBike", "aBike", undefined, [
        jsonNode("subtotal", "total", 282.5),
        jsonNode("aBike__weight", "Bike__weight", {type: "real", exact: "49/5"}),
        jsonNode("Frame", "Frame", undefined, [jsonNode("Frame__cost", "cost", 250)])])]);
    assert.deepStrictEqual(values(text, paths), [[282.5, 9.8, 250]]);
    const w = page();
    const xml = new w.InstanceConverter(text).convertFromClaferMooOutputToXML();
    const doc = new w.DOMParser().parseFromString(xml, "text/xml");
    const cost = [...doc.getElementsByTagName("clafer")].find(c => c.getAttribute("id") === "cost");
    assert.equal(cost.getAttribute("instanceUid"), "Frame__cost");
});

test("mixed JSON and legacy uploads export the original selected instance", () => {
    const first = '{"formatVersion":2,"elements":[{"uid":"x","declarationUid":"x","value":123456789012345678901234567890,"elements":[]}]}\n';
    const second = instance(2, "x -> int = 2\n");
    const third = jsonInstance([jsonNode("x", "x", {type: "real", exact: "1/3"})]);
    const w = page();
    const converter = new w.InstanceConverter(first + second + third);
    const processor = new w.InstanceProcessor(converter.convertFromClaferMooOutputToXML());
    assert.equal(processor.getInstanceCount(), 3);
    assert.equal(converter.getInstanceData(1), first);
    assert.equal(converter.getInstanceData(2), second.replace(/\n*$/, "\n"));
    assert.equal(converter.getInstanceData(3), third);
});

test("JSON strings, reference targets and XML characters are preserved", () => {
    const literal = '&lt; \" < > & Z3> price$1';
    const text = jsonInstance([jsonNode('a"&', 'A"&', literal), jsonNode("r", "r", "Wheel$1__cost")]);
    const w = page(), converter = new w.InstanceConverter(text);
    const xml = converter.convertFromClaferMooOutputToXML();
    const doc = new w.DOMParser().parseFromString(xml, "text/xml");
    assert.equal(doc.getElementsByTagName("parsererror").length, 0);
    assert.equal(JSON.parse(doc.getElementsByTagName("value")[1].getAttribute("v")), literal);
    const processor = new w.InstanceProcessor(xml);
    assert.equal(processor.getFieldValue(1, ["root", "r"], "string"), "Wheel$1__cost");
    const plain = jsonInstance([jsonNode("x", "x", literal)]);
    const p = new w.InstanceProcessor(new w.InstanceConverter(plain).convertFromClaferMooOutputToXML());
    assert.equal(p.getFieldValue(1, ["root", "x"], "string"), literal);
});

test("new JSON rejects duplicate identities and missing declaration mapping", () => {
    const w = page();
    assert.throws(() => new w.InstanceConverter(jsonInstance([jsonNode("x", "a", 1), jsonNode("x", "b", 2)]))
        .convertFromClaferMooOutputToXML(), /Duplicate/);
    assert.throws(() => new w.InstanceConverter(jsonInstance([{uid: "x", elements: []}]))
        .convertFromClaferMooOutputToXML(), /Missing declarationUid/);
});

test("incomplete records remain available without becoming instances", () => {
    const w = page(), converter = new w.InstanceConverter("Solver ready\n" + jsonInstance([jsonNode("x", "x", 1)]) + '{"elements":');
    const processor = new w.InstanceProcessor(converter.convertFromClaferMooOutputToXML());
    assert.equal(processor.getInstanceCount(), 1);
    assert.equal(converter.residualInstanceText, '{"elements":');
    assert.equal(converter.residualExtraText, "Solver ready\n");
});


test("JSON values preserve whitespace, NUL and integer token spelling", () => {
    const w = page();
    const literal = "a\nb\tc\rd\u0000";
    const text = jsonInstance([jsonNode("x", "x", literal)]);
    let xml = new w.InstanceConverter(text).convertFromClaferMooOutputToXML();
    assert.equal(new w.DOMParser().parseFromString(xml, "text/xml").getElementsByTagName("parsererror").length, 0);
    assert.equal(new w.InstanceProcessor(xml).getFieldValue(1, ["root", "x"], "string"), literal);
    const large = '{"formatVersion":2,"elements":[{"uid":"x","declarationUid":"x","value":9007199254740993,"elements":[]}]}\n';
    xml = new w.InstanceConverter(large).convertFromClaferMooOutputToXML();
    assert.equal(new w.InstanceProcessor(xml).getFieldValue(1, ["root", "x"], "string"), "9007199254740993");
});

test("single-state temporal configurations retain explicit declaration mapping", () => {
    const w = page();
    const trace = JSON.stringify({states: [{formatVersion: 2, elements: [jsonNode("x$1", "x", 3)]}], loop: 0}) + "\n";
    const p = new w.InstanceProcessor(new w.InstanceConverter(trace).convertFromClaferMooOutputToXML());
    assert.equal(p.getFieldValue(1, ["root", "x"], "int"), 3);
    assert.throws(() => new w.InstanceConverter('{"states":[{"elements":[]},{"elements":[]}],"loop":0}\n')
        .convertFromClaferMooOutputToXML(), /single-state/);
});

test("bitvector and unknown JSON primitive value objects are read without failing", () => {
    const w = page();
    const text = jsonInstance([
        jsonNode("a", "a", { type: "bv", width: 8, hex: "0x05", unsigned: "5" }),
        jsonNode("b", "b", { type: "bv", width: 8, hex: "0x00", unsigned: "0" }),
        jsonNode("c", "c", { type: "bv", width: 8, hex: "0x0f" }),
        jsonNode("d", "d", { type: "double", value: 1.5 }),
        jsonNode("e", "e", { type: "future", value: 42, tag: "<raw>" })
    ]);
    const xml = new w.InstanceConverter(text).convertFromClaferMooOutputToXML();
    const doc = new w.DOMParser().parseFromString(xml, "text/xml");
    assert.equal(doc.getElementsByTagName("parsererror").length, 0);
    const p = new w.InstanceProcessor(xml);
    assert.equal(p.getFieldValue(1, ["root", "a"], "int"), 5);
    assert.equal(p.getFieldValue(1, ["root", "a"], "string"), "5");
    assert.equal(p.getFieldValue(1, ["root", "b"], "int"), 0);
    assert.equal(p.getFieldValue(1, ["root", "b"], "string"), "0");
    assert.equal(p.getFieldValue(1, ["root", "c"], "int"), 15);
    assert.equal(p.getFieldValue(1, ["root", "d"], "int"), 1.5);
    assert.equal(p.getFieldValue(1, ["root", "e"], "string"), '{"type":"future","value":42,"tag":"<raw>"}');
});
