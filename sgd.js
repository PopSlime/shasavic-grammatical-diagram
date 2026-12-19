import { loadSgdComponentsPromise } from "./sgd-components.js";
import * as Modline from "./modline.js";

const nodeObservers = new Map();
function onResize(node) {
	const observers = nodeObservers.get(node);
	if (!observers.resizeObserverInit) {
		observers.resizeObserverInit = true;
		return;
	}
	redrawAllLines();
}
function observe(node, skipInit) {
	const observers = nodeObservers.get(node);
	if (observers)
		return;

	const resizeObserver = new ResizeObserver(() => onResize(node));
	resizeObserver.observe(node);

	nodeObservers.set(node, {
		resizeObserver,
		resizeObserverInit: skipInit,
	});
}

function prepareDrawAllOfType(dataAttrName, lineType) {
	const srcs = document.querySelectorAll("[" + dataAttrName + "]");
	for (let i = 0; i < srcs.length; i++) {
		const src = srcs[i];
		const dst = document.getElementById(src.getAttribute(dataAttrName));
		Modline.prepareDraw(src, dst, lineType);
		observe(src);
		observe(dst);
	}
}

let sgdComponentsLoaded = false;
function redrawAllLines() {
	if (!sgdComponentsLoaded)
		return;
	
	Modline.reset();

	prepareDrawAllOfType("modifies", Modline.LineTypes.Modifying);
	prepareDrawAllOfType("defixing-through", Modline.LineTypes.Defixing);
	prepareDrawAllOfType("equicorp-with", Modline.LineTypes.Equicorp);

	Modline.drawAll();
}
loadSgdComponentsPromise.then(() => {
	sgdComponentsLoaded = true;
	redrawAllLines();
});
window.onresize = redrawAllLines;
observe(document.body, true);
