/** @typedef Modline */
const Modline = (function () {

/** @typedef {{ x: number, y: number, width: number, height: number }} BoundingBox */
/** @type {BoundingBox} */
const zeroBbox = { x: 0, y: 0, width: 0, height: 0 };
/** @typedef {[x: number, y: number]} Vec2 */

/**
 * @param {Vec2} a
 * @param {Vec2} b
 * @returns {Vec2}
 */
function vecAdd(a, b) {
	return [a[0] + b[0], a[1] + b[1]];
}
/**
 * @param {Vec2} a
 * @param {Vec2} b
 * @returns {Vec2}
 */
function vecSubstract(a, b) {
	return [a[0] - b[0], a[1] - b[1]];
}
/**
 * @param {number} k
 * @param {Vec2} v
 * @returns {Vec2}
 */
function vecScalarMultiply(k, v) {
	return [k * v[0], k * v[1]];
}
/**
 * @param {Vec2} v
 * @returns {Vec2}
 */
function vecNormalize(v) {
	const length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
	return [v[0] / length, v[1] / length];
}

/**
 * @param {Element} el
 */
function getAnchorElement(el) {
	if (el.classList.contains("axis"))
		return el.firstElementChild;
	return el;
}

/**
 * @param {BoundingBox} bbox
 * @returns {Vec2}
 */
function getCenter(bbox) {
	return [bbox.x + bbox.width / 2, bbox.y + bbox.height / 2];
}

/**
 * @param {BoundingBox} bbox
 * @param {Side} side
 * @param {number} perc
 * @returns {Vec2}
 */
function getAnchor(bbox, side, perc) {
	if (side == Side.Bottom)
		return [bbox.x + bbox.width * perc, bbox.y + bbox.height];
	if (side == Side.Top)
		return [bbox.x + bbox.width * perc, bbox.y];
}

/**
 * @param {Element} el
 * @returns {BoundingBox}
 */
function getAbsoluteRect(el) {
	const rect = el.getBoundingClientRect();
	let paddingX = 2;
	if (el.classList.contains("officicle"))
		paddingX = 16;
	return {
		x: rect.x + window.scrollX + paddingX,
		y: rect.y + window.scrollY,
		width: rect.width - paddingX * 2,
		height: rect.height,
	};
}

/**
 * @param {Element} node
 */
function getGroupNode(node) {
	let result = null;
	do {
		const classList = node.classList;
		if (classList.contains("officicle") || classList.contains("base"))
			result = node;
		node = node.parentElement;
	} while (node);
	return result;
}

/**
 * @param {Vec2[]} points
 */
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

/**
 * @param {SVGSVGElement} svg
 * @param {BoundingBox} bbox
 */
function setSvgBbox(svg, bbox) {
	svg.style.left = bbox.x + "px";
	svg.style.top = bbox.y + "px";
	svg.style.width = bbox.width + "px";
	svg.style.height = bbox.height + "px";
	svg.setAttribute("viewBox", bbox.x + ' ' + bbox.y + ' ' + bbox.width + ' ' + bbox.height);
}

/**
 * @typedef {{ src: Element, dst: Element, lineType: LineType }} LineRequest
 * @type {LineRequest[]}
 */
const requests = [];

function reset() {
	requests.length = 0;
	const oldLines = document.getElementsByClassName("modline");
	for (let i = oldLines.length - 1; i >= 0; --i) {
		oldLines[i].remove();
	}
}

/**
 * @param {string} dataAttrName
 * @param {LineType} lineType
 */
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
	/**
	 * @typedef {{ node: Element, bbox: BoundingBox, center: Vec2, top: NodeSide, bottom: NodeSide, groupNode: Element }} NodeData
	 * @typedef {{ nodeData: NodeData, side: Side }} NodeSide
	 * @type {Map<Element, NodeData>& { getOrInsertComputed: (key: Element, callback: (key: Element) => NodeData) => NodeData }}
	 */
	const allNodeData = new Map();
	/**
	 * @typedef {{ flow: Flow, req: LineRequest, nodeSideData: NodeSideData }} NodeLineData
	 * @typedef {{ min: number, max: number, lines: NodeLineData[] }} NodeSideData
	 * @type {Map<NodeSide, NodeSideData> & { getOrInsertComputed: (key: NodeSide, callback: (key: NodeSide) => NodeSideData) => NodeSideData }}
	 */
	const allNodeSideData = new Map();
	/**
	 * @type {Map<NodeSide, NodeSideData> & { getOrInsertComputed: (key: NodeSide, callback: (key: NodeSide) => NodeSideData) => NodeSideData }}
	 */
	const allNodeSideGroupData = new Map();
	/**
	 * @param {Element} node
	 */
	function getOrCreateNodeData(node) {
		return allNodeData.getOrInsertComputed(node, node => {
			const bbox = getAbsoluteRect(node);
			const nodeData = {
				node,
				bbox,
				center: getCenter(bbox),
				groupNode: getGroupNode(node),
			};
			for (const k in Side) {
				/** @type {Side} */
				const side = Side[k];
				nodeData[side] = { nodeData, side };
			}
			return nodeData;
		});
	}
	/**
	 * @param {Map<NodeSide, NodeSideData> & { getOrInsertComputed: (key: NodeSide, callback: (key: NodeSide) => NodeSideData) => NodeSideData }} map
	 * @param {NodeSide} side
	 */
	function getOrCreateNodeSideData(map, side) {
		return map.getOrInsertComputed(side, nodeSide => {
			const bbox = nodeSide.nodeData.bbox;
			return {
				min: bbox.x,
				max: bbox.x + bbox.width,
				lines: [],
			};
		});
	}
	/**
	 * @param {LineRequest} req
	 * @param {Element} node
	 * @param {Side} side
	 * @param {Flow} flow
	 */
	function collectNode(req, node, side, flow) {
		const nodeData = getOrCreateNodeData(node);

		const nodeSideData = getOrCreateNodeSideData(allNodeSideData, nodeData[side]);
		const nodeLineData = { flow: flow, req, nodeSideData };
		nodeSideData.lines.push(nodeLineData);

		const nodeGroupData = getOrCreateNodeData(nodeData.groupNode);
		const nodeSideGroupData = getOrCreateNodeSideData(allNodeSideGroupData, nodeGroupData[side]);
		nodeSideGroupData.lines.push(nodeLineData);
	}
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		const side = req.lineType.sides[0]; // TODO
		collectNode(req, req.src, side, Flow.Src);
		collectNode(req, req.dst, side, Flow.Dst);
	}

	/**
	 * @param {NodeLineData} line
	 */
	function calculateSignedDistance(line) {
		const thisNodeCenter = allNodeData.get(line.req[line.flow]).center;
		const oppositeNodeCenter = allNodeData.get(line.req[opposite(line.flow)]).center;
		return oppositeNodeCenter[0] - thisNodeCenter[0];
	}
	// Arrange requests per node side group
	for (const [nodeSideGroup, nodeSideGroupData] of allNodeSideGroupData) {
		const bbox = getAbsoluteRect(nodeSideGroup.nodeData.node);
		const lines = nodeSideGroupData.lines;
		lines.sort((a, b) => {
			const da = calculateSignedDistance(a);
			const db = calculateSignedDistance(b);
			if (da * db < 0)
				return da < 0 ? -1 : 1;
			return db - da;
		});
		const lineCount = nodeSideGroupData.lines.length;
		let isRearranged;
		let iteration = 0;
		/**
		 * @typedef {{ index: number, perc: number }} AnchorBreakpoint
		 * @type {AnchorBreakpoint[]}
		 */
		const bps = [{ index: 0, perc: 0 }, { index: lineCount, perc: 1 }];
		do {
			isRearranged = false;
			let bpi = 0;
			let bp0 = bps[0];
			let bp1 = bps[1];
			for (let i = 0; i < lineCount; i++) {
				if (i >= bp1.index) {
					bpi++;
					bp0 = bps[bpi];
					bp1 = bps[bpi + 1];
				}
				const line = lines[i];
				const node = allNodeData.get(line.req[line.flow]);
				const nodeSideData = allNodeSideData.get(node[nodeSideGroup.side]);
				const bpPerc = (i - bp0.index + 1) / (bp1.index + 1);
				const perc = (1 - bpPerc) * bp0.perc + bpPerc * bp1.perc;
				const anchor = [
					getAnchor(bbox, nodeSideGroup.side, perc)[0],
					getAnchor(node.bbox, nodeSideGroup.side, perc)[1]
				];
				if (iteration < 10) {
					if (anchor[0] < nodeSideData.min) {
						bps.splice(bpi + 1, 0, {
							index: i,
							perc: (nodeSideData.min - nodeSideGroupData.min) / (nodeSideGroupData.max - nodeSideGroupData.min),
						});
						isRearranged = true;
					}
					else if (anchor[0] > nodeSideData.max) {
						bps.splice(bpi + 1, 0, {
							index: i + 1,
							perc: (nodeSideData.max - nodeSideGroupData.min) / (nodeSideGroupData.max - nodeSideGroupData.min),
						});
						isRearranged = true;
					}
					if (isRearranged) {
						iteration++;
						break;
					}
				}
				line.req[line.flow + "Anchor"] = anchor;
			}
		} while (isRearranged && iteration <= 10);
		if (iteration >= 10) {
			console.error("Could not arrange anchors within limited iterations", nodeSideGroup, nodeSideGroupData);
		}
	}

	// Draw
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		req.lineType.func(req.srcAnchor, req.dstAnchor);
	}
}

/** @typedef {(srcAnchor: Vec2, dstAnchor: Vec2) => void} DrawLineFunc*/

/** @type {DrawLineFunc} */
function drawModifyingLine(srcAnchor, dstAnchor) {
	/** @type {number} */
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
	setSvgBbox(svg, zeroBbox);
	const pathBbox = getAbsoluteRect(path);
	setSvgBbox(svg, pathBbox);
}

/** @type {DrawLineFunc} */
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
	setSvgBbox(svg, zeroBbox);
	const pathBbox = getAbsoluteRect(path);
	setSvgBbox(svg, pathBbox);
}

/**
 * @enum {string}
 */
const Side = {
	Top: "top",
	Bottom: "bottom",
}
/**
 * @enum {string}
 */
const Flow = {
	Src: "src",
	Dst: "dst",
}
/**
 * @param {Flow} flow
 * @returns {Flow}
 */
function opposite(flow) {
	if (flow == Flow.Src)
		return Flow.Dst;
	if (flow == Flow.Dst)
		return Flow.Src;
	return flow;
}
/**
 * @typedef {{ func: DrawLineFunc, sides: Side[] }} LineType
 * @enum {LineType}
 */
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
