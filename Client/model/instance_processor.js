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

// Instance Processor is used to work with sets of configurations presented as XML

function InstanceProcessor (sourceXML) {
    this.source = (new XMLHelper()).stringToXML(sourceXML);
    this.xmlHelper = new XMLHelper();
}

// the number of a value: n/d is a fraction, e.g. 49/5 is 9.8; any other text is as Number reads it
InstanceProcessor.number = function(value)
{
	var fraction = /^\s*(-?[0-9]+)\/([0-9]+)\s*$/.exec(value);
	return fraction ? Number(fraction[1]) / Number(fraction[2]) : Number(value);
};

// returns the number of instances in the set
InstanceProcessor.method("getInstanceCount", function() 
{
	var elements = this.source.getElementsByTagName("instance");
	if (elements == null)
		return 0;

	return elements.length;
});

InstanceProcessor.method("makeXMLPath", function(pathArray)
{
	var result = "";

	for (var i = 0; i < pathArray.length; i++)
	{
		if (i > 0)
		{
			result += '/subclafers';
		}

		result += '/' + 'clafer[@id="' + pathArray[i] + '"]';
	}

	return result;
});




// returns feature value of featureName feature of an instance number instanceIndex
// forceNumeric forces to return an integer

InstanceProcessor.method("getFieldValue", function(instanceIndex, claferPath, type) 
{
	try
	{
        var xPath = 'instances/instance[' + instanceIndex + ']' + this.makeXMLPath(claferPath);
        var clafers = this.xmlHelper.queryXML(this.source, xPath);
		if (clafers.length == 0)
		{
//			alert("Feature value not found: '" + instanceIndex + " " + claferPath + "'");

			if (type == 'int')
			{
				return "none";
			}

			if (type == 'bool')
				return "-";

			return "none";
		}

		var results = new Array();

		if (type == 'bool')
		{
			return "yes";			
		}

		for (var resultId = 0; resultId < clafers.length; resultId++)
		{
			var result;

			for (var i = 0; i < clafers[resultId].childNodes.length; i++)
			{
				var current = clafers[resultId].childNodes[i];

				if (current.tagName == "value")
				{
					value = current.getAttribute("v");
                            if (current.getAttribute("encoding") === "json") value = JSON.parse(value);
                            else value = value.decodeHTML();
					break;
				}
			}

			if (type == "string")
				results.push(value);
			else if (type == "int") // an integer, a decimal, or a real as an exact fraction n/d (Z3)
				results.push(InstanceProcessor.number(value));
			else results.push(value);

		}

//		if (type == 'boolclafer')
//			alert(claferPath + "|" + results[0]);

		if (results.length == 1)
		{
			if (type == 'int')
				return results[0]; // cannot join numbers!
			else
				return results[0];
		}

		return "{" + results.join("; ") + "}";
	}
	catch(e)
	{
		alert("Error while checking the feature specified by: '" + instanceIndex + " " + claferPath + "'");
		return "";
	}
		
});
/*
InstanceProcessor.method("getInstanceName", function(){
	try {
		var ClaferId = this.xmlHelper.queryXML(this.source, "/instances/instance/clafer/@id");
	} catch(e) {
		alert("Could not get a clafer id of the instance root");
		return "";
	}
	
	return ClaferId[0].nodeValue;
});
*/