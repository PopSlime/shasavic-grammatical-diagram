/**
 * @param {string} html
 */
function importTemplate(html) {
	const template = document.createElement("template");
	template.innerHTML = html;
	return template;
}

import officiumChildStylesheet from "./sgd-components/officium-child.css" with { type: "css" };

import officiumTemplateHTML from "./sgd-components/officium.html" with { type: "text" };
import officiumStylesheet from "./sgd-components/officium.css" with { type: "css" };
const officiumTemplate = importTemplate(officiumTemplateHTML);
class SgdOfficiumElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(officiumTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [officiumChildStylesheet, officiumStylesheet];
	}
}
customElements.define("sgd-officium", SgdOfficiumElement);

import qualisTemplateHTML from "./sgd-components/qualis.html" with { type: "text" };
import qualisStylesheet from "./sgd-components/qualis.css" with { type: "css" };
const qualisTemplate = importTemplate(qualisTemplateHTML);
class SgdQualisElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(qualisTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [officiumChildStylesheet, qualisStylesheet];
	}
}
customElements.define("sgd-qualis", SgdQualisElement);

import axisTemplateHTML from "./sgd-components/axis.html" with { type: "text" };
import axisStylesheet from "./sgd-components/axis.css" with { type: "css" };
const axisTemplate = importTemplate(axisTemplateHTML);
class SgdAxisElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(axisTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [axisStylesheet];
	}
}
customElements.define("sgd-axis", SgdAxisElement);

import cofixTemplateHTML from "./sgd-components/cofix.html" with { type: "text" };
import cofixStylesheet from "./sgd-components/cofix.css" with { type: "css" };
const cofixTemplate = importTemplate(cofixTemplateHTML);
class SgdCofixElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(cofixTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [officiumChildStylesheet, cofixStylesheet];
	}
}
customElements.define("sgd-cofix", SgdCofixElement);

import quotationTemplateHTML from "./sgd-components/quotation.html" with { type: "text" };
import quotationStylesheet from "./sgd-components/quotation.css" with { type: "css" };
const quotationTemplate = importTemplate(quotationTemplateHTML);
class SgdQuotationElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(quotationTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [quotationStylesheet];
	}
}
customElements.define("sgd-quotation", SgdQuotationElement);

import interCofixTemplateHTML from "./sgd-components/inter-cofix.html" with { type: "text" };
import interCofixStylesheet from "./sgd-components/inter-cofix.css" with { type: "css" };
const interCofixTemplate = importTemplate(interCofixTemplateHTML);
class SgdInterCofixElement extends HTMLElement {
	constructor() {
		super();
		const shadow = this.attachShadow({ mode: "open" });
		shadow.appendChild(interCofixTemplate.content.cloneNode(true));
		shadow.adoptedStyleSheets = [interCofixStylesheet];
	}
}
customElements.define("sgd-inter-cofix", SgdInterCofixElement);

export const loadSgdComponentsPromise = Promise.all(
	[
		"sgd-officium",
		"sgd-qualis",
		"sgd-axis",
		"sgd-cofix",
		"sgd-quotation",
		"sgd-inter-cofix",
	].map(e => customElements.whenDefined(e))
);
