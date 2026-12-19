import { loadSgdComponentsPromise } from "./sgd-components.js";
import * as Modline from "./modline.js";

let sgdComponentsLoaded = false;
function redrawAllLines() {
	if (!sgdComponentsLoaded)
		return;
	
	Modline.reset();

	Modline.prepareDrawAllOfType("modifies", Modline.LineTypes.Modifying);
	Modline.prepareDrawAllOfType("defixing-through", Modline.LineTypes.Defixing);
	Modline.prepareDrawAllOfType("equicorp-with", Modline.LineTypes.Equicorp);

	Modline.drawAll();
}
loadSgdComponentsPromise.then(() => {
	sgdComponentsLoaded = true;
	redrawAllLines();
});
window.onresize = redrawAllLines;
