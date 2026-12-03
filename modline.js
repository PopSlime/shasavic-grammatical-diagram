Modline = (function () {
function vecAdd(a, b) {
	return [a[0] + b[0], a[1] + b[1]];
}
function vecSubstract(a, b) {
	return [a[0] - b[0], a[1] - b[1]];
}
function vecScalarMultiply(k, v) {
	return [k * v[0], k * v[1]];
}
function vecNormalize(v) {
	const length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
	return [v[0] / length, v[1] / length];
}

function getAnchorElement(el) {
	if (el.classList.contains("axis"))
		return el.firstElementChild;
	return el;
}

function getCenter(bbox) {
	return [bbox.x + bbox.width / 2, bbox.y + bbox.height / 2];
}

function getAnchor(bbox, side, perc) {
	if (side == Side.Bottom)
		return [bbox.x + bbox.width * perc, bbox.y + bbox.height];
	if (side == Side.Top)
		return [bbox.x + bbox.width * perc, bbox.y];
}

function getAbsoluteRect(el) {
	const rect = el.getBoundingClientRect();
	return {
		x: rect.x + window.scrollX,
		y: rect.y + window.scrollY,
		width: rect.width,
		height: rect.height,
	};
}

function makeRoundedCornerPathData(points) {
	let pc2;
	let p0 = points[0];
	let d = "M" + p0[0] + "," + p0[1];
	for (let i = 1; i < points.length; i++) {
		const p1 = points[i];
		if (i > 1) {
			const pc0 = vecAdd(p0, vecScalarMultiply(4, vecNormalize(vecSubstract(p1, p0))));
			const cw =
				(p1[0] - p0[0]) * (pc2[1] - p0[1]) -
				(p1[1] - p0[1]) * (pc2[0] - p0[0]);
			d += " A 4,4 0 0 " + (cw > 0 ? 1 : 0) + " " + pc0[0] + "," + pc0[1];
		}
		const pc1 = (i < points.length - 1)
			? vecSubstract(p1, vecScalarMultiply(4, vecNormalize(vecSubstract(p1, p0))))
			: p1;
		d += " L " + pc1[0] + "," + pc1[1];
		pc2 = p0;
		p0 = p1;
	}
	return d;
}

function setSvgBbox(svg, x, y, w, h) {
	svg.style.left = x + "px";
	svg.style.top = y + "px";
	svg.style.width = w + "px";
	svg.style.height = h + "px";
	svg.setAttribute("viewBox", x + ' ' + y + ' ' + w + ' ' + h);
}

const requests = [];

function reset() {
	requests.length = 0;
	const oldLines = document.getElementsByClassName("modline");
	for (let i = oldLines.length - 1; i >= 0; --i) {
		oldLines[i].remove();
	}
}

function prepareDrawAllOfType(dataAttrName, lineType) {
	const srcs = document.querySelectorAll("[" + dataAttrName + "]");
	for (let i = 0; i < srcs.length; i++) {
		const src = srcs[i];
		const dst = document.getElementById(src.getAttribute(dataAttrName));
		requests.push({
			src: getAnchorElement(src),
			dst: getAnchorElement(dst),
			lineType,
		});
	}
}

function drawAll() {
	// Collect nodes
	const allNodeData = new Map();
	const allNodeSideData = new Map();
	function collectNode(req, node, side, flow) {
		const nodeData = allNodeData.getOrInsertComputed(node, node => {
			const nodeData = {
				center: getCenter(getAbsoluteRect(node)),
			};
			for (const k in Side) {
				const side = Side[k];
				nodeData[side] = { node, side };
			}
			return nodeData;
		});
		const nodeSideData = allNodeSideData.getOrInsertComputed(nodeData[side], _ => ({
			lines: [],
		}));
		nodeSideData.lines.push({ flow: flow, req });
	}
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		const side = req.lineType.sides[0]; // TODO
		collectNode(req, req.src, side, Flow.Src);
		collectNode(req, req.dst, side, Flow.Dst);
	}

	// Arrange requests per node side
	function calculateDistance(line) {
		const thisNodeCenter = allNodeData.get(line.req[line.flow]).center;
		const oppositeNodeCenter = allNodeData.get(line.req[opposite(line.flow)]).center;
		return oppositeNodeCenter[0] - thisNodeCenter[0];
	}
	for (const [nodeSide, nodeSideData] of allNodeSideData) {
		const bbox = getAbsoluteRect(nodeSide.node);
		const lines = nodeSideData.lines;
		lines.sort((a, b) => calculateDistance(a) - calculateDistance(b));
		const lineCount = nodeSideData.lines.length;
		for (let i = 0; i < lineCount; i++) {
			const line = lines[i];
			line.req[line.flow + "Anchor"] = getAnchor(bbox, nodeSide.side, (i + 1) / (lineCount + 1));
		}
	}

	// Draw
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		req.lineType.func(req.srcAnchor, req.dstAnchor);
	}
}

function drawModifyingLine(srcAnchor, dstAnchor) {
	const markerHeight = document.getElementById("marker-arrow").markerHeight.baseVal;
	markerHeight.convertToSpecifiedUnits(SVGLength.SVG_LENGTHTYPE_NUMBER);
	dstAnchor[1] += markerHeight.value / 2;

	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.classList.add("modline");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

	const pathY = Math.max(srcAnchor[1], dstAnchor[1]) + 12; // TODO: auto offset
	const pathPoints = [srcAnchor, [srcAnchor[0], pathY], [dstAnchor[0], pathY], dstAnchor];
	path.setAttribute("d", makeRoundedCornerPathData(pathPoints));
	path.setAttribute("marker-end", "url(#marker-arrow)");

	svg.appendChild(path);
	svg.style.position = "absolute";
	document.body.appendChild(svg);
	setSvgBbox(svg, 0, 0, 0, 0);
	const pathBbox = getAbsoluteRect(path);
	setSvgBbox(svg, pathBbox.x, pathBbox.y, pathBbox.width, pathBbox.height);
}

function drawDefixingLine(srcAnchor, dstAnchor) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.classList.add("modline");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

	const pathY = Math.max(srcAnchor[1], dstAnchor[1]) - 12; // TODO: auto offset
	const pathPoints = [srcAnchor, [srcAnchor[0], pathY], [dstAnchor[0], pathY], dstAnchor];
	path.setAttribute("d", makeRoundedCornerPathData(pathPoints));

	svg.appendChild(path);
	svg.style.position = "absolute";
	document.body.appendChild(svg);
	setSvgBbox(svg, 0, 0, 0, 0);
	const pathBbox = getAbsoluteRect(path);
	setSvgBbox(svg, pathBbox.x, pathBbox.y, pathBbox.width, pathBbox.height);
}

const Side = {
	Top: "top",
	Bottom: "bottom",
}
const Flow = {
	Src: "src",
	Dst: "dst",
}
function opposite(flow) {
	if (flow == Flow.Src)
		return Flow.Dst;
	if (flow == Flow.Dst)
		return Flow.Src;
	return flow;
}
const LineTypes = {
	Modifying: { func: drawModifyingLine, sides: [Side.Bottom] },
	Defixing: { func: drawDefixingLine, sides: [Side.Top] },
}

return {
	reset,
	prepareDrawAllOfType,
	drawAll,
	LineTypes,
};
})();
