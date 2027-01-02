/*
Copyright (C) 2012 - 2014 Alexander Murashkin, Neil Redman <http://gsd.uwaterloo.ca>

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies
of the Software, and to permit persons to whom the Software is furnished to do
so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

/* instance processing class */

function InstanceConverter(source)
{
	// the prompts of clafersg's REPLs and of claferIG, also those before 0.6.1
	this.instances = ["Choco> ", "Alloy> ", "Z3> ", "ClaferChocoIG> ", "claferIG> ", "ClaferZ3IG> "].reduce(function(text, prompt) { return text.replace(new RegExp("(^|\\n)" + prompt, "g"), "$1"); }, source);
	this.residualText = "";
}

InstanceConverter.method("legacyXML", function(){
	var myRegExp = /\b([^:= ]*)[ ]*\:?[ ]*([^:=]*)[ \t]*\=?[ \t]*(.*)/;
	var instanceRegExp = /^=== Instance ([0-9]*) Begin ===$/gm;
	var instanceEndRegExp = /^[-][-][-] Instance ([0-9]*) End [-][-][-]$/m;
//	var topClaferExp = /\^([^:= ]*)[ ]*\:?[ ]*([^:=]*)[ ]*\=?[ ]*([^ ]*)\b/;

	var result = '<?xml version="1.0"?><instances>';
	var instanceTextArray = new Array();

	var match = instanceRegExp.exec(this.instances);

	this.residualExtraText = ""; // this is anything left after the processing: some debug text, etc.
	this.residualInstanceText = ""; // this contains incomplete instances (without "Instance End" marker)

	if (match == null) // meaning no instances
	{
		this.residualExtraText = this.instances;
		result += '</instances>';
		return result;		
	}

	var mPos1 = 0;
	var mPos2 = match.index;

	var text = this.instances.substring(0, match.index).trim();

	if (text.length > 0)
		text += "\n";

	this.residualExtraText = text;

	while (match = instanceRegExp.exec(this.instances)) 
	{
		mPos1 = mPos2;
		mPos2 = match.index;
	    instanceTextArray.push(this.instances.substring(mPos1, mPos2));
	}

	instanceTextArray.push(this.instances.substring(mPos2, this.instances.length));

	for (var instanceID = 0; instanceID < instanceTextArray.length; instanceID++)
	{
		var instanceText = instanceTextArray[instanceID];

		var match = instanceEndRegExp.exec(instanceText);

		if (!match)
		{
			// likely, we either have a formatting problem, or the instance data is not fully received
			this.residualInstanceText = instanceText;
			break; 
		}

		var text = instanceText.substring(match.index + match[0].length, match.index + match[0].length + instanceText.length).trim();
		if (text.length > 0)
			text += "\n";

		this.residualExtraText = this.residualExtraText + text; 
		// handling a case when something is printed between instances, then it goes to the residualExtraText
		
		instanceText = instanceText.substring(0, match.index); // removing this unnecessary things
		match = null;

		result += '\n<instance>';

		result += '\n<clafer id="' + 'root' + '" counter="' + '0' + '">';
		result += '<super>' + 'clafer' + '</super>';
		result += '<value id="" counter=""></value>';
		result += '<subclafers>';			

		var temp = "";
		var oldpos = -1;
		var pos = 0;
		var tabSize = 1;

		var lines = instanceText.split("\n");
	
		var line = 0; // we skip the instance label

		while (line < lines.length) // loop through all the lines in the instance
		{
			var s = lines[line];

			if (s.trim().length == 0)
			{
				line++;
				continue;
			}

			if (s.charAt(0) == "=" || s.charAt(0) == "-")
			{
				line++;
				continue;
			}

			line++;

			if (s.trim().length == 0)
			{
				line++;
				continue;
			}

			if (s.charAt(0) == "=" || s.charAt(0) == "-")
			{
				line++;
				continue;
			}
		
			var lineMatch = myRegExp.exec(s);
			if (lineMatch == null)
				continue;
				
			pos = lineMatch.index;
			
			var indent = 0;
			
			if (oldpos != -1)
			{					
				if (pos > oldpos) // nesting level increases
				{
					tabSize = pos - oldpos;
					result += ""; // don't do anything, clafers will be nested after the loop
				}
				else
				{
					result += "</subclafers></clafer>";
					if (pos < oldpos)
					{
						for (var j = 0; j < (oldpos - pos) / tabSize; j++)
						{
							result += "</subclafers></clafer>";
						}
					}
				}
									
				oldpos = pos;
			}
			else oldpos = 0;
			
			var claferParts = lineMatch[1].split("$");
			var claferId = claferParts[0];
			var claferCounter = claferParts[1];
				
			// Choco-solver's text has the value after " = " (cost -> int = 3, ref -> A = A$1), claferIG's
			// (Alloy's and Z3's) after "->" (cost$1 -> 3, Feature$1 : Base -> 3). A value of
			// claferIG's text that has "=" in it, e.g. a string, is cut there.
			var declaration = lineMatch[2];
			value = lineMatch[3].trim(); // value can be numeric or another instance clafer, it does not matter
			var arrow = declaration.indexOf("->");
			if (arrow >= 0)
			{
				if (s.indexOf("=") < 0)
					value = declaration.substring(arrow + 2).trim();
				declaration = declaration.substring(0, arrow);
			}

			var superClafer = declaration.trim();
			if (superClafer == "clafer")
				superClafer = "";
			result += '\n<clafer id="' + claferId + '" counter="' + claferCounter + '">';
			result += '<super>' + superClafer + '</super>';
			result += '<value v="' + value.encodeHTML() + '"/>';
			result += '<subclafers>';
		}

		result += "</subclafers></clafer>"; // close the current clafer

		for (var j = 0; j < oldpos / tabSize; j++)
		{
			result += "</subclafers></clafer>"; // close all the clafers on the way to the current one
		}

		result += "</subclafers></clafer>"; // close the ROOT
		result += "</instance>";
	}

	result += '</instances>';

	return result;
});

// Split complete records without losing their original bytes (including exact numeric values).
// A solver response and subsequently uploaded legacy text may share one stream.
InstanceConverter.method("records", function() {
    var records = [], extra = [], pending = [], number = null;
    var lines = this.instances.split(/(?<=\n)/);
    for (var line of lines) {
        var text = line.trim();
        if (number !== null) {
            pending.push(line);
            if (text === "--- Instance " + number + " End ---") {
                records.push({ text: pending.join(""), model: null });
                pending = []; number = null;
            }
            continue;
        }
        var start = /^=== Instance ([0-9]+) Begin ===$/.exec(text);
        if (start) { number = start[1]; pending = [line]; continue; }
        if (text.startsWith("{")) {
            try {
                var model = InstanceConverter.parseJSON(text);
                if (Array.isArray(model.states)) {
                    if (model.states.length !== 1 || model.loop !== 0)
                        throw new Error("The variant view requires a single-state trace");
                    model = model.states[0];
                }
                if (!Array.isArray(model.elements)) throw new Error("Expected an instance with elements");
                records.push({ text: line, model: model });
            } catch (error) {
                if (!line.endsWith("\n")) { pending = [line]; break; }
                throw new Error("Invalid JSON instance: " + error.message);
            }
        } else extra.push(line);
    }
    this.residualExtraText = extra.join("");
    this.residualInstanceText = pending.join("");
    return records;
});

// Preserve primitive numeric token spelling, including integers outside JavaScript's safe range.
// Quoted strings are tokens too, so numbers within strings are never rewritten.
InstanceConverter.parseJSON = function(text) {
    var tokens = /"(?:\\.|[^"\\])*"|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/g;
    var strings = (text.match(tokens) || []).filter(t => t[0] === '"').map(t => JSON.parse(t));
    var prefix = "\u0000clafer-number:";
    while (strings.some(s => s.startsWith(prefix))) prefix += ":";
    var encoded = text.replace(tokens, token => token[0] === '"' ? token : JSON.stringify(prefix + token));
    return JSON.parse(encoded, function(key, value) {
        if (typeof value === "string" && value.startsWith(prefix)) {
            var token = value.substring(prefix.length);
            return key === "value" && typeof this.uid === "string"
                ? { type: "number", exact: token }
                : Number(token);
        }
        return value;
    });
};

InstanceConverter.xmlAttribute = function(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;").replace(/\t/g, "&#9;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
};

InstanceConverter.jsonXML = function(model) {
    var escape = InstanceConverter.xmlAttribute;
    var ids = new Set();
    function node(c) {
        if (typeof c.uid !== "string" || !Array.isArray(c.elements)) throw new Error("Invalid JSON instance node");
        if (ids.has(c.uid)) throw new Error("Duplicate JSON instance ID: " + c.uid);
        ids.add(c.uid);
        // New output carries the declaration explicitly. The fallback is only for pre-0.7.0 JSON.
        var declaration = c.declarationUid;
        if (typeof declaration !== "string") {
            if (model.formatVersion >= 2) throw new Error("Missing declarationUid in JSON instance");
            declaration = c.uid.replace(/\$[0-9]+$/, "");
        }
        var value = c.value;
        if (value && typeof value === "object") {
            if ((value.type === "real" || value.type === "number") && value.exact !== undefined) value = value.exact;
            else if (value.type === "double" && value.value !== undefined) value = value.value;
            else if (value.type === "bv" && (value.unsigned !== undefined || value.hex !== undefined))
                value = value.unsigned !== undefined ? value.unsigned : value.hex;
            else value = JSON.stringify(value);
        }
        if (value === undefined || value === null) value = "";
        // id is a declaration lookup key; instanceUid and counter are opaque object identities.
        return '<clafer id="' + escape(declaration) + '" instanceUid="' + escape(c.uid)
            + '" counter="' + escape(c.uid) + '"><super>' + escape(c.super || "")
            + '</super><value encoding="json" v="' + escape(JSON.stringify(String(value))) + '"/><subclafers>'
            + c.elements.map(node).join("") + '</subclafers></clafer>';
    }
    return '<instance><clafer id="root" counter="0"><super>clafer</super><value v=""/>'
        + '<subclafers>' + model.elements.map(node).join("") + '</subclafers></clafer></instance>';
};

InstanceConverter.method("convertFromClaferMooOutputToXML", function() {
    var content = this.records().map(function(record) {
        if (record.model) return InstanceConverter.jsonXML(record.model);
        return new InstanceConverter(record.text).legacyXML()
            .replace(/^<\?xml[^>]*><instances>/, "").replace(/<\/instances>$/, "");
    }).join("");
    return '<?xml version="1.0"?><instances>' + content + '</instances>';
});

// Export a selected instance in its original format; never round-trip numbers through JavaScript.
InstanceConverter.method("getInstanceData", function(instanceID) {
    var record = this.records()[instanceID - 1];
    return record ? record.text.replace(/\n*$/, "\n") : "";
});
