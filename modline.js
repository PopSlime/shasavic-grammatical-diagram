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
	if (el.classList.contains("axis") || el.classList.contains("base"))
		return el.firstElementChild;
	if (el.nodeName == "SGD-AXIS")
		return el.shadowRoot.getElementById("inner");
	if (el.nodeName == "SGD-QUALIS")
		return el.shadowRoot.getElementById("outer");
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
 * @param {Node} node
 */
function getGroupNode(node) {
	let result = node;
	do {
		if (node.nodeName.startsWith("SGD-"))
			result = node;
		else if (node.classList) {
			const classList = node.classList;
			if (classList.contains("officicle") || classList.contains("base")) {
				result = node;
			}
		}
		node = node.parentNode || node.host;
	} while (node && !(node.classList && node.classList.contains("quotation")) && node.nodeName != "SGD-QUOTATION");
	return result;
}

/**
 * @param {number} v
 * @param {NodeSideData} nodeSideGroupData
 */
function getPerc(v, nodeSideGroupData) {
	return (v - nodeSideGroupData.min) / (nodeSideGroupData.max - nodeSideGroupData.min);
}

/**
 * @param {Vec2[]} points
 */
function makePathData(points) {
	const p0 = points[0];
	let d = "M" + p0[0] + "," + p0[1];
	for (let i = 1; i < points.length; i++) {
		const p = points[i];
		d += " L " + p[0] + "," + p[1];
	}
	return d;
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
 * @typedef {{ src: Element, dst: Element, srcSide: Side, dstSide: Side, srcAnchor: Vec2, dstAnchor: Vec2, lineType: LineType }} LineRequest
 * @type {LineRequest[]}
 */
const requests = [];
/**
 * @typedef {{ cross: number, min: number, max: number }} LineCrossing
 * @type {LineCrossing[]}
 */
const crossings = [];

function reset() {
	requests.length = 0;
	crossings.length = 0;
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
	 * @typedef {{ min: number, max: number, cross: number, side: Side, lines: NodeLineData[] }} NodeSideData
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
				cross: getAnchor(bbox, side.side, 0.5)[1],
				side: side.side,
				lines: [],
			};
		});
	}
	/**
	 * @param {LineRequest} req
	 * @param {NodeData} nodeData
	 * @param {NodeData} oppositeNodeData
	 * @param {Side[]} sides
	 * @param {Flow} flow
	 */
	function collectNode(req, nodeData, oppositeNodeData, sides, flow) {
		let side = null;
		let nodeSideData = null;
		let dist = Number.POSITIVE_INFINITY;
		for (let i = 0; i < sides.length; i++) {
			const candidateSide = sides[i];
			const candidateNodeSideData = getOrCreateNodeSideData(allNodeSideData, nodeData[candidateSide]);
			const candidateDist = Math.abs(oppositeNodeData.center[1] - candidateNodeSideData.cross);
			
			if (candidateDist < dist) {
				side = candidateSide;
				nodeSideData = candidateNodeSideData;
				dist = candidateDist;
			}
			if (dist < 32) {
				break;
			}
		}

		const nodeLineData = { flow: flow, req, nodeSideData };
		nodeSideData.lines.push(nodeLineData);

		const nodeGroupData = getOrCreateNodeData(nodeData.groupNode);
		const nodeSideGroupData = getOrCreateNodeSideData(allNodeSideGroupData, nodeGroupData[side]);
		nodeSideGroupData.lines.push(nodeLineData);

		req[flow + "Side"] = side;
	}
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		const srcNodeData = getOrCreateNodeData(req.src);
		const dstNodeData = getOrCreateNodeData(req.dst);
		collectNode(req, srcNodeData, dstNodeData, req.lineType.srcSides, Flow.Src);
		collectNode(req, dstNodeData, srcNodeData, req.lineType.dstSides, Flow.Dst);
	}

	/**
	 * @param {NodeLineData} line
	 */
	function computeNodeLineCompareKey(line) {
		const thisNodeCenter = allNodeData.get(line.req[line.flow]).center;
		const oppositeNodeCenter = allNodeData.get(line.req[opposite(line.flow)]).center;
		const signedDist = oppositeNodeCenter[0] - thisNodeCenter[0];
		const isSameSide = line.req.srcSide == line.req.dstSide;
		const clusterIndex = (signedDist < 0 ? 1 : 2) ^ (isSameSide ? 1 : 0);
		return { clusterIndex, signedDist, isSameSide };
	}
	// Arrange requests per node side group
	for (const [nodeSideGroup, nodeSideGroupData] of allNodeSideGroupData) {
		const bbox = getAbsoluteRect(nodeSideGroup.nodeData.node);
		const lines = nodeSideGroupData.lines;
		lines.sort((a, b) => {
			const ka = computeNodeLineCompareKey(a);
			const kb = computeNodeLineCompareKey(b);
			if (ka.clusterIndex != kb.clusterIndex)
				return ka.clusterIndex - kb.clusterIndex;
			let dd = ka.signedDist - kb.signedDist;
			if (ka.isSameSide)
				dd = -dd;
			return dd;
		});
		const lineCount = nodeSideGroupData.lines.length;
		let isRearranged;
		let iteration = 0;
		/**
		 * @typedef {{ index: number, perc: number }} AnchorBreakpoint
		 * @type {AnchorBreakpoint[]}
		 */
		const bps = [
			{ index: 0, perc: getPerc(lines[0].nodeSideData.min, nodeSideGroupData) },
			{ index: lineCount, perc: getPerc(lines[lineCount - 1].nodeSideData.max, nodeSideGroupData) },
		];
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
							perc: getPerc(nodeSideData.min, nodeSideGroupData),
						});
						isRearranged = true;
					}
					else if (anchor[0] > nodeSideData.max) {
						bps.splice(bpi + 1, 0, {
							index: i + 1,
							perc: getPerc(nodeSideData.max, nodeSideGroupData),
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

	/**
	 * @param {LineRequest} req
	 */
	function computeLineRequestCompareKey(req) {
		const isSameSide = req.srcSide == req.dstSide;
		const dist = Math.abs(req.srcAnchor[0] - req.dstAnchor[0]);
		return { isSameSide, dist };
	}
	// Draw
	requests.sort((a, b) => {
		const ka = computeLineRequestCompareKey(a);
		const kb = computeLineRequestCompareKey(b);
		const c = (kb.isSameSide ? 1 : 0) - (ka.isSameSide ? 1 : 0);
		if (c != 0)
			return c;
		return ka.dist - kb.dist;
	});
	for (let i = 0; i < requests.length; i++) {
		const req = requests[i];
		req.lineType.func(req);
	}
}

/** @typedef {(req: LineRequest) => void} DrawLineFunc*/

/**
 * @param {number} cross
 */
function binarySearchCrossings(cross) {
	let l = 0, r = crossings.length - 1;
	while (l <= r) {
		const m = l + (r - l >> 1);
		const c = crossings[m].cross;
		if (c == cross)
			return m;
		if (c < cross)
			l = m + 1;
		else
			r = m - 1;
	}
	return ~l;
}

/**
 * @param {LineRequest} req
 */
function makePathPoints(req) {
	const srcAnchor = req.srcAnchor;
	const dstAnchor = req.dstAnchor;

	let cross;
	let crossMin = Number.NEGATIVE_INFINITY;
	let crossMax = Number.POSITIVE_INFINITY;
	if (req.srcSide == req.dstSide) {
		const side = req.srcSide;
		if (side == Side.Top)
			cross = crossMax = Math.min(srcAnchor[1], dstAnchor[1]) - 12;
		else
			cross = crossMin = Math.max(srcAnchor[1], dstAnchor[1]) + 12;
	}
	else {
		cross = (srcAnchor[1] + dstAnchor[1]) / 2;
		crossMin = Math.min(srcAnchor[1], dstAnchor[1]) + 12;
		crossMax = Math.max(srcAnchor[1], dstAnchor[1]) - 12;
	}
	const min = Math.min(srcAnchor[0], dstAnchor[0]);
	const max = Math.max(srcAnchor[0], dstAnchor[0]);

	let rearrangeFlag;
	let conflictingCrossMin = cross, conflictingCrossMax = cross, candidateCross = cross;
	let it = 0;
	do {
		if (it++ >= 10)
			break;
		rearrangeFlag = false;
		let i = binarySearchCrossings(candidateCross - 8);
		if (i < 0)
			i = ~i;
		for (; i < crossings.length; i++) {
			const crossing = crossings[i];
			if (crossing.cross >= candidateCross + 8)
				break;
			if (
				(min < crossing.min && max < crossing.min) ||
				(min > crossing.max && max > crossing.max)
			)
				continue;
			
			const iCrossMin = crossing.cross - 8, iCrossMax = crossing.cross + 8;
			if (conflictingCrossMin > iCrossMin) {
				conflictingCrossMin = iCrossMin;
				rearrangeFlag = true;
			}
			if (conflictingCrossMax < iCrossMax) {
				conflictingCrossMax = iCrossMax;
				rearrangeFlag = true;
			}
			if (!rearrangeFlag)
				continue;
			
			let nextCandidateCross, nextCandidateCrossAlt;
			if (cross - conflictingCrossMin <= conflictingCrossMax - cross) {
				nextCandidateCross = conflictingCrossMin;
				nextCandidateCrossAlt = conflictingCrossMax;
			}
			else {
				nextCandidateCross = conflictingCrossMax;
				nextCandidateCrossAlt = conflictingCrossMin;
			}
			if (nextCandidateCross >= crossMin && nextCandidateCross <= crossMax)
				candidateCross = nextCandidateCross;
			else if (nextCandidateCrossAlt >= crossMin && nextCandidateCrossAlt <= crossMax)
				candidateCross = nextCandidateCrossAlt;
			else {
				console.error("No enough space to rearrange conflicting crossings", req);
				rearrangeFlag = false;
				candidateCross = cross;
			}
			break;
		}
	} while (rearrangeFlag);
	cross = candidateCross;

	let i = binarySearchCrossings(cross);
	if (i < 0)
		i = ~i;
	crossings.splice(i, 0, { cross, min, max });
	return [srcAnchor, [srcAnchor[0], cross], [dstAnchor[0], cross], dstAnchor];
}

/** @type {DrawLineFunc} */
function drawModifyingLine(req) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.classList.add("modline");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

	const pathPoints = makePathPoints(req);

	/** @type {number} */
	const markerHeight = document.getElementById("marker-arrow").markerHeight.baseVal;
	markerHeight.convertToSpecifiedUnits(SVGLength.SVG_LENGTHTYPE_NUMBER);
	const dstAnchor = req.dstAnchor;
	if (req.dstSide == Side.Top)
		dstAnchor[1] -= markerHeight.value / 2;
	else
		dstAnchor[1] += markerHeight.value / 2;
	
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
function drawDefixingLine(req) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.classList.add("modline");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

	const pathPoints = makePathPoints(req);
	
	path.setAttribute("d", makeRoundedCornerPathData(pathPoints));

	svg.appendChild(path);
	svg.style.position = "absolute";
	document.body.appendChild(svg);
	setSvgBbox(svg, zeroBbox);
	const pathBbox = getAbsoluteRect(path);
	setSvgBbox(svg, pathBbox);
}

/** @type {DrawLineFunc} */
function drawEquicorpLine(req) {
	const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
	svg.classList.add("modline");
	const path = document.createElementNS("http://www.w3.org/2000/svg", "path");

	const pathPoints = makePathPoints(req);
	
	path.setAttribute("d", makeRoundedCornerPathData(pathPoints));
	svg.appendChild(path);
	
	const auxPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
	auxPath.classList.add("aux-no-stroke");
	
	const halfLen = path.getTotalLength() / 2;
	const mp0 = path.getPointAtLength(halfLen - 1);
	const mp1 = path.getPointAtLength(halfLen);
	const mp2 = path.getPointAtLength(halfLen + 1);
	const auxPathPoints = [
		[mp0.x, mp0.y],
		[mp1.x, mp1.y],
		[mp2.x, mp2.y],
	];
	
	auxPath.setAttribute("d", makePathData(auxPathPoints));
	auxPath.setAttribute("marker-mid", "url(#marker-equicorp)");
	svg.appendChild(auxPath);
	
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
 * @typedef {{ func: DrawLineFunc, srcSides: Side[], dstSides: Side[] }} LineType
 * @enum {LineType}
 */
const LineTypes = {
	Modifying: {
		func: drawModifyingLine,
		srcSides: [Side.Bottom, Side.Top],
		dstSides: [Side.Bottom, Side.Top],
	},
	Defixing: {
		func: drawDefixingLine,
		srcSides: [Side.Top, Side.Bottom],
		dstSides: [Side.Top, Side.Bottom],
	},
	Equicorp: {
		func: drawEquicorpLine,
		srcSides: [Side.Top, Side.Bottom],
		dstSides: [Side.Top, Side.Bottom],
	},
}

return {
	reset,
	prepareDrawAllOfType,
	drawAll,
	LineTypes,
};
})();
